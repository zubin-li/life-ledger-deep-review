//! Backup files in chunks, for the Mac app. The page only holds numbers: a path comes from a system dialog and stays
//! here. An import is opened when it is picked and read through that same open file until the page drops it, or the window
//! goes or loads again. An export is written beside its target and renamed over it only when it is complete and checked.
use super::MAX_JSON_IMPORT_BYTES;
use crc32fast::Hasher;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::fs::{self, File, OpenOptions};
use std::io::{self, Read, Seek, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use tauri::ipc::{InvokeBody, Request, Response};

const MAX_READ_CHUNK: u64 = 1024 * 1024;
const HANDLE_HEADER: &str = "x-life-ledger-handle";
const INVALID_HANDLE: &str = "invalid-handle";
const DEFAULT_LLMEDIA_FILENAME: &str = "life-ledger-media-backup.llmedia";

fn failed(error: io::Error) -> String {
    if error.kind() == io::ErrorKind::StorageFull { "disk-full".into() } else { error.to_string() }
}

/// A replacement written beside its target. Dropping it deletes the temporary file; only `commit` touches the target.
struct PendingWrite {
    file: File,
    temporary: PathBuf,
    target: PathBuf,
    crc: Hasher,
}

impl PendingWrite {
    fn create(target: &Path) -> Result<Self, String> {
        let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
            .map_err(|e| e.to_string())?.as_nanos();
        let temporary = target.with_file_name(format!(".life-ledger-backup-{}-{}.tmp", std::process::id(), nonce));
        let file = OpenOptions::new().write(true).create_new(true).open(&temporary).map_err(failed)?;
        Ok(Self { file, temporary, target: target.to_path_buf(), crc: Hasher::new() })
    }

    fn write(&mut self, bytes: &[u8]) -> Result<(), String> {
        self.file.write_all(bytes).map_err(failed)?;
        self.crc.update(bytes);
        Ok(())
    }

    fn commit(self, sync: fn(&File) -> io::Result<()>) -> Result<(), String> {
        sync(&self.file).and_then(|()| fs::rename(&self.temporary, &self.target)).map_err(failed)
    }
}

impl Drop for PendingWrite {
    fn drop(&mut self) {
        // after a commit there is nothing left under this name
        let _ = fs::remove_file(&self.temporary);
    }
}

// Keep an existing backup intact until the replacement is fully written on the same filesystem.
pub fn write_backup_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let mut pending = PendingWrite::create(path)?;
    pending.write(bytes)?;
    pending.commit(File::sync_all)
}

struct Source {
    file: File,
    crc: Hasher,
}

struct Files {
    last: u64,
    imports: BTreeMap<u64, Source>,
    exports: BTreeMap<u64, PendingWrite>,
}

impl Files {
    const fn new() -> Self {
        Self { last: 0, imports: BTreeMap::new(), exports: BTreeMap::new() }
    }

    /// Imports and exports share one counter, so a number of one kind never names a file of the other.
    fn number(&mut self) -> u64 {
        self.last += 1;
        self.last
    }

    fn import(&mut self, path: &Path) -> Result<(u64, u64), String> {
        let extension = path.extension().and_then(|value| value.to_str()).map(str::to_ascii_lowercase);
        let limit = match extension.as_deref() {
            Some("json") => MAX_JSON_IMPORT_BYTES,
            Some("llmedia") => u64::MAX,
            _ => return Err("unsupported-file-type".into()),
        };
        let file = File::open(path).map_err(failed)?;
        let length = file.metadata().map_err(failed)?.len();
        if length > limit {
            return Err("file-too-large".into());
        }
        let id = self.number();
        self.imports.insert(id, Source { file, crc: Hasher::new() });
        Ok((id, length))
    }

    fn source(&mut self, id: u64) -> Result<&mut Source, String> {
        self.imports.get_mut(&id).ok_or_else(|| INVALID_HANDLE.into())
    }

    /// Back to the start of the file that was opened when it was picked; the path is not looked at again.
    fn open_read(&mut self, id: u64) -> Result<(), String> {
        let source = self.source(id)?;
        source.file.rewind().map_err(failed)?;
        source.crc = Hasher::new();
        Ok(())
    }

    fn read(&mut self, id: u64, max_bytes: u64) -> Result<Vec<u8>, String> {
        let source = self.source(id)?;
        let mut chunk = Vec::new();
        (&source.file).take(max_bytes.min(MAX_READ_CHUNK)).read_to_end(&mut chunk).map_err(failed)?;
        source.crc.update(&chunk);
        Ok(chunk)
    }

    fn checksum(&mut self, id: u64) -> Result<u32, String> {
        Ok(self.source(id)?.crc.clone().finalize())
    }

    fn export(&mut self, target: &Path) -> Result<u64, String> {
        let pending = PendingWrite::create(target)?;
        let id = self.number();
        self.exports.insert(id, pending);
        Ok(id)
    }

    fn write(&mut self, id: u64, bytes: &[u8]) -> Result<(), String> {
        let written = self.exports.get_mut(&id).ok_or(INVALID_HANDLE)?.write(bytes);
        if written.is_err() {
            self.exports.remove(&id);
        }
        written
    }

    /// `crc` is what the page sent; anything else on this side is not renamed over the old file.
    fn close_write(&mut self, id: u64, crc: u32) -> Result<u32, String> {
        let pending = self.exports.remove(&id).ok_or(INVALID_HANDLE)?;
        let checksum = pending.crc.clone().finalize();
        if checksum != crc {
            return Err("backup-checksum-mismatch".into());
        }
        pending.commit(File::sync_all)?;
        Ok(checksum)
    }

    fn clear(&mut self) {
        self.imports.clear();
        self.exports.clear();
    }
}

static FILES: Mutex<Files> = Mutex::new(Files::new());

fn files() -> MutexGuard<'static, Files> {
    // one panic must not stop every later backup
    FILES.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// The local window went or loaded again, or the app is quitting: unfinished exports are deleted.
pub fn reset() {
    files().clear();
}

fn sanitize_llmedia_filename(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.contains('/') || trimmed.contains('\\') {
        return DEFAULT_LLMEDIA_FILENAME.to_string();
    }
    let lower = trimmed.to_ascii_lowercase();
    if !lower.ends_with(".llmedia") {
        return DEFAULT_LLMEDIA_FILENAME.to_string();
    }
    let stem = &trimmed[..trimmed.len() - ".llmedia".len()];
    let candidate = format!("{stem}.llmedia");
    let valid = !stem.is_empty()
        && candidate.len() <= 120
        && candidate
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '-' | '_'));
    if valid { candidate } else { DEFAULT_LLMEDIA_FILENAME.to_string() }
}

// The two pickers stay on the main thread; everything that reads or writes is async.
#[tauri::command]
pub fn backup_pick_import() -> Result<Value, String> {
    let Some(path) = rfd::FileDialog::new().add_filter("Life Ledger backup", &["json", "llmedia"]).pick_file() else {
        return Ok(json!({ "cancelled": true }));
    };
    let (uri, length) = files().import(&path)?;
    let name = path.file_name().map(|value| value.to_string_lossy().to_string());
    Ok(json!({ "cancelled": false, "uri": uri, "displayName": name, "length": length }))
}

#[tauri::command]
pub fn backup_pick_export(file_name: String) -> Result<Value, String> {
    let dialog = rfd::FileDialog::new()
        .set_file_name(sanitize_llmedia_filename(&file_name))
        .add_filter("Life Ledger media backup", &["llmedia"]);
    let Some(path) = dialog.save_file() else {
        return Ok(json!({ "cancelled": true }));
    };
    let uri = files().export(&path)?;
    Ok(json!({ "cancelled": false, "uri": uri }))
}

#[tauri::command]
pub async fn backup_write_chunk(request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("invalid-body".into());
    };
    let handle = request.headers().get(HANDLE_HEADER)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<u64>().ok())
        .ok_or(INVALID_HANDLE)?;
    files().write(handle, bytes)
}

#[tauri::command]
pub async fn backup_close_write(handle: u64, crc: u32) -> Result<Value, String> {
    let checksum = files().close_write(handle, crc)?;
    Ok(json!({ "checksum": checksum.to_string() }))
}

#[tauri::command]
pub async fn backup_abort_write(handle: u64) -> Result<(), String> {
    files().exports.remove(&handle);
    Ok(())
}

#[tauri::command]
pub async fn backup_open_read(uri: u64) -> Result<Value, String> {
    files().open_read(uri)?;
    Ok(json!({ "handle": uri }))
}

#[tauri::command]
pub async fn backup_read_chunk(handle: u64, max_bytes: u64) -> Result<Response, String> {
    let chunk = files().read(handle, max_bytes)?;
    Ok(Response::new(chunk))
}

/// Nothing needs this picked file any more. Without this it stays open, and its disk cannot be ejected.
#[tauri::command]
pub async fn backup_drop_import(uri: u64) -> Result<(), String> {
    files().imports.remove(&uri);
    Ok(())
}

/// The file stays open: a restore reads it again after the preview.
#[tauri::command]
pub async fn backup_close_read(handle: u64) -> Result<Value, String> {
    let checksum = files().checksum(handle)?;
    Ok(json!({ "checksum": checksum.to_string() }))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A fresh directory that is removed again.
    struct Dir(PathBuf);

    impl Dir {
        fn new() -> Self {
            static NEXT: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
            let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
            let count = NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
            let dir = std::env::temp_dir().join(format!("ll-backup-io-{}-{nonce}-{count}", std::process::id()));
            fs::create_dir(&dir).unwrap();
            Self(dir)
        }

        fn names(&self) -> Vec<String> {
            let mut names: Vec<String> = fs::read_dir(&self.0).unwrap()
                .map(|entry| entry.unwrap().file_name().to_string_lossy().to_string())
                .collect();
            names.sort();
            names
        }

        fn old_backup(&self) -> PathBuf {
            let path = self.0.join("backup.llmedia");
            fs::write(&path, b"old").unwrap();
            path
        }

        fn assert_only_the_old_backup(&self) {
            assert_eq!(self.names(), ["backup.llmedia"], "no temporary file is left");
            assert_eq!(fs::read(self.0.join("backup.llmedia")).unwrap(), b"old");
        }
    }

    impl Drop for Dir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn crc(bytes: &[u8]) -> u32 {
        let mut hasher = Hasher::new();
        hasher.update(bytes);
        hasher.finalize()
    }

    #[test]
    fn over_160_mib_round_trips_in_chunks() {
        const CHUNK: usize = 64 * 1024;
        const CHUNKS: usize = 170 * 16;
        let dir = Dir::new();
        let target = dir.0.join("large.llmedia");
        let mut files = Files::new();
        let mut sent = Hasher::new();
        let id = files.export(&target).unwrap();
        let mut chunk = vec![7u8; CHUNK];
        for index in 0..CHUNKS {
            chunk[..8].copy_from_slice(&(index as u64).to_le_bytes());
            sent.update(&chunk);
            files.write(id, &chunk).unwrap();
        }
        let sent = sent.finalize();
        assert_eq!(files.close_write(id, sent), Ok(sent));
        let (uri, length) = files.import(&target).unwrap();
        assert_eq!(length, (CHUNKS * CHUNK) as u64);
        assert!(length > 160 * 1024 * 1024);
        // twice: the restore reads the same open file again
        for _ in 0..2 {
            files.open_read(uri).unwrap();
            let mut received = Hasher::new();
            let mut total = 0;
            loop {
                let part = files.read(uri, u64::MAX).unwrap();
                if part.is_empty() {
                    break;
                }
                assert!(part.len() as u64 <= MAX_READ_CHUNK);
                total += part.len() as u64;
                received.update(&part);
            }
            assert_eq!((total, received.finalize()), (length, sent));
            assert_eq!(files.checksum(uri), Ok(sent));
        }
        assert_eq!(dir.names(), ["large.llmedia"]);
    }

    #[test]
    fn a_replaced_file_does_not_change_what_was_picked() {
        let dir = Dir::new();
        let path = dir.old_backup();
        let mut files = Files::new();
        let (uri, _) = files.import(&path).unwrap();
        write_backup_atomic(&path, b"another").unwrap();
        files.open_read(uri).unwrap();
        assert_eq!(files.read(uri, 100).unwrap(), b"old");
    }

    #[test]
    fn sanitize_llmedia_filename_accepts_safe_names_and_rejects_paths() {
        assert_eq!(sanitize_llmedia_filename("life-ledger-media-2026-10.llmedia"), "life-ledger-media-2026-10.llmedia");
        assert_eq!(sanitize_llmedia_filename("life-ledger-media-2026-10.LLMEDIA"), "life-ledger-media-2026-10.llmedia");
        assert_eq!(sanitize_llmedia_filename("/tmp/evil/secret.llmedia"), DEFAULT_LLMEDIA_FILENAME);
        assert_eq!(sanitize_llmedia_filename("subdir\\secret.llmedia"), DEFAULT_LLMEDIA_FILENAME);
        assert_eq!(sanitize_llmedia_filename("notes.json"), DEFAULT_LLMEDIA_FILENAME);
    }

    #[test]
    fn only_json_has_an_import_limit() {
        let dir = Dir::new();
        let mut files = Files::new();
        let mut import = |name: &str, length: u64| {
            let path = dir.0.join(name);
            File::create(&path).unwrap().set_len(length).unwrap();
            files.import(&path).map(|(_, length)| length)
        };
        assert_eq!(import("a.llmedia", 200 * 1024 * 1024), Ok(200 * 1024 * 1024));
        assert_eq!(import("A.LLMEDIA", 1), Ok(1));
        assert_eq!(import("a.json", MAX_JSON_IMPORT_BYTES), Ok(MAX_JSON_IMPORT_BYTES));
        assert_eq!(import("b.json", MAX_JSON_IMPORT_BYTES + 1), Err("file-too-large".into()));
        assert_eq!(import("a.txt", 1), Err("unsupported-file-type".into()));
        assert_eq!(import("a", 1), Err("unsupported-file-type".into()));
    }

    #[test]
    fn an_unfinished_export_leaves_the_old_file_and_nothing_else() {
        let dir = Dir::new();
        let target = dir.old_backup();
        let mut files = Files::new();
        let start = |files: &mut Files| {
            let id = files.export(&target).unwrap();
            files.write(id, b"half").unwrap();
            assert_eq!(dir.names().len(), 2);
            id
        };
        let id = start(&mut files);
        files.exports.remove(&id); // abort
        dir.assert_only_the_old_backup();
        start(&mut files);
        files.clear();
        dir.assert_only_the_old_backup();
        start(&mut files);
        drop(files);
        dir.assert_only_the_old_backup();
        let mut files = Files::new();
        let id = start(&mut files);
        assert_eq!(files.close_write(id, crc(b"other")), Err("backup-checksum-mismatch".into()));
        dir.assert_only_the_old_backup();
    }

    #[test]
    fn a_failed_sync_keeps_the_old_file() {
        let dir = Dir::new();
        let target = dir.old_backup();
        let mut pending = PendingWrite::create(&target).unwrap();
        pending.write(b"new").unwrap();
        let result = pending.commit(|_| Err(io::ErrorKind::StorageFull.into()));
        assert_eq!(result, Err("disk-full".into()));
        dir.assert_only_the_old_backup();
    }

    #[test]
    fn a_failed_rename_keeps_the_original_and_cleans_up() {
        let dir = Dir::new();
        let file = dir.0.join("backup.json");
        fs::write(&file, b"old").unwrap();
        write_backup_atomic(&file, b"new").unwrap();
        assert_eq!(fs::read(&file).unwrap(), b"new");
        let blocked = dir.0.join("blocked.json");
        fs::create_dir(&blocked).unwrap();
        fs::write(blocked.join("original"), b"keep").unwrap();
        assert!(write_backup_atomic(&blocked, b"replacement").is_err());
        assert_eq!(fs::read(blocked.join("original")).unwrap(), b"keep");
        assert_eq!(dir.names(), ["backup.json", "blocked.json"], "temporary file is cleaned up");
    }

    #[test]
    fn invalid_handles_are_refused() {
        let dir = Dir::new();
        let target = dir.old_backup();
        let mut files = Files::new();
        let invalid = Err::<(), String>(INVALID_HANDLE.into());
        assert_eq!(files.write(99, b"x"), invalid);
        assert_eq!(files.open_read(99), invalid);
        let (import, _) = files.import(&target).unwrap();
        assert_eq!(files.write(import, b"x"), invalid, "a picked import cannot be written");
        let (dropped, _) = files.import(&target).unwrap();
        files.imports.remove(&dropped);
        assert_eq!(files.open_read(dropped), invalid, "a dropped import is closed");
        assert_eq!(files.open_read(import), Ok(()), "the others stay open");
        assert_eq!(files.close_write(import, 0).map(drop), invalid);
        let export = files.export(&target).unwrap();
        assert_eq!(files.open_read(export), invalid);
        files.write(export, b"new").unwrap();
        files.close_write(export, crc(b"new")).unwrap();
        assert_eq!(files.write(export, b"more"), invalid, "nothing is written after the commit");
        assert_eq!(files.close_write(export, crc(b"new")).map(drop), invalid);
        assert_eq!(fs::read(&target).unwrap(), b"new");
    }

    // A real full disk: a few-megabyte volume of its own.
    #[cfg(target_os = "macos")]
    #[test]
    fn a_full_disk_says_so_and_keeps_the_old_file() {
        fn hdiutil(args: &[&std::ffi::OsStr]) {
            let status = std::process::Command::new("/usr/bin/hdiutil").args(args).arg("-quiet").status().unwrap();
            assert!(status.success(), "hdiutil {args:?}");
        }
        struct Mounted(PathBuf);
        impl Drop for Mounted {
            fn drop(&mut self) {
                hdiutil(&["detach".as_ref(), self.0.as_os_str(), "-force".as_ref()]);
            }
        }
        let dir = Dir::new();
        let image = dir.0.join("full.dmg");
        let volume = dir.0.join("volume");
        fs::create_dir(&volume).unwrap();
        hdiutil(&["create".as_ref(), "-size".as_ref(), "8m".as_ref(), "-fs".as_ref(), "HFS+".as_ref(), image.as_os_str()]);
        hdiutil(&["attach".as_ref(), image.as_os_str(), "-nobrowse".as_ref(), "-mountpoint".as_ref(), volume.as_os_str()]);
        let _mounted = Mounted(volume.clone());
        let target = volume.join("backup.llmedia");
        fs::write(&target, b"old").unwrap();
        let mut files = Files::new();
        let id = files.export(&target).unwrap();
        let chunk = vec![1u8; 64 * 1024];
        let error = (0..256).find_map(|_| files.write(id, &chunk).err());
        assert_eq!(error, Some("disk-full".into()));
        assert_eq!(fs::read(&target).unwrap(), b"old");
        let left = fs::read_dir(&volume).unwrap()
            .filter(|entry| entry.as_ref().unwrap().file_name().to_string_lossy().ends_with(".tmp"))
            .count();
        assert_eq!(left, 0, "the temporary file is deleted");
    }
}
