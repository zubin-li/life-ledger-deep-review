import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const appJs = appSource();
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const libRs = read("src-tauri/src/lib.rs");
const backupIo = read("src-tauri/src/desktop/backup_io.rs");
const buildRs = read("src-tauri/build.rs");
const bridgeJs = read("desktop/mac/backup-bridge.js");
const localCapability = JSON.parse(read("src-tauri/capabilities/local-only.json"));
const defaultCapability = JSON.parse(read("src-tauri/capabilities/default.json"));
const COMMANDS = ["pick_import", "pick_export", "write_chunk", "close_write", "abort_write", "drop_import", "open_read", "read_chunk", "close_read"]
  .map(name => `backup_${name}`);

test("desktop backup bridge is progressive enhancement", () => {
  assert.match(appJs, /desktopNativeBackup = Boolean\([\s\S]*desktopBridge\?\.chunks/);
  assert.match(appJs, /if \(pageState\.androidNativeBackup \|\| pageState\.desktopNativeBackup\) \{\s*await previewAndroidImport\(\);\s*return;\s*\}\s*clearImportSelection\(\);[^\n]*\s*input\.click\(\);/);
});

test("only the local window gets the bridge and may call its commands", () => {
  assert.equal(libRs.match(/backup-bridge\.js/g).length, 1);
  assert.match(libRs.slice(libRs.indexOf("fn open_local_window"), libRs.indexOf("fn validate_cloud_url")), /backup-bridge\.js/);
  const cloud = libRs.slice(libRs.indexOf("fn add_cloud_capability"), libRs.indexOf("fn remember_cloud"));
  assert.doesNotMatch(cloud, /backup/);
  for (const command of COMMANDS) {
    const permission = `allow-${command.replaceAll("_", "-")}`;
    assert.ok(localCapability.permissions.includes(permission), permission);
    assert.ok(!defaultCapability.permissions.includes(permission), permission);
    assert.ok(buildRs.includes(`"${command}"`), command);
    assert.equal(libRs.split(`backup_io::${command},`).length, 3, `${command} is registered in both handler lists`);
    assert.ok(bridgeJs.includes(`"${command}"`), command);
  }
});

test("the page passes numbers and a suggested name, never a path", () => {
  const signatures = backupIo.split("#[tauri::command]").slice(1).map(part => part.slice(0, part.indexOf("{")));
  assert.equal(signatures.length, COMMANDS.length);
  for (const signature of signatures) {
    const args = signature.slice(signature.indexOf("(") + 1, signature.indexOf(")"));
    for (const arg of args.split(",").filter(Boolean)) {
      assert.match(arg.trim(), /^(file_name: String|request: Request<'_>|(handle|uri|max_bytes): u64|crc: u32)$/, signature);
    }
  }
});

test("the whole-file commands and their size cap are gone", () => {
  for (const text of [libRs, buildRs, bridgeJs, JSON.stringify(localCapability)]) {
    assert.doesNotMatch(text, /save.backup.binary|open.backup.file|saveBackupBinary|openBackupFile|MAX_BINARY_IMPORT_BYTES|160 \* 1024/i);
  }
});

test("P0 M7-2: both Mac backup exports use synced same-directory atomic replacement", () => {
  assert.match(libRs, /write_backup_atomic\(&path, payload\.contents\.as_bytes\(\)\)\?/);
  assert.match(backupIo, /target\.with_file_name/);
  assert.match(backupIo, /create_new\(true\)/);
  assert.match(backupIo, /sync\(&self\.file\)\.and_then\(\|\(\)\| fs::rename\(&self\.temporary, &self\.target\)\)/);
  assert.equal(backupIo.match(/pending\.commit\(File::sync_all\)/g).length, 2, "JSON and chunked exports");
  assert.equal(backupIo.match(/fs::rename/g).length, 1);
});

test("unfinished exports are dropped when the local window goes or reloads, and when the app quits", () => {
  assert.equal(libRs.match(/backup_io::reset\(\)/g).length, 3);
  assert.match(libRs, /WindowEvent::Destroyed => \{\s*if label == "local" \{\s*backup_io::reset\(\);/);
  assert.match(libRs, /window\.label\(\) == "local" && payload\.event\(\) == tauri::webview::PageLoadEvent::Started \{\s*backup_io::reset\(\);/);
  assert.match(libRs, /RunEvent::Exit\) \{\s*backup_io::reset\(\);/);
});
