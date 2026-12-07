use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{plugin::PluginHandle, Manager, State, Wry};

pub const PLUGIN_NAME: &str = "life-ledger-backup";
const PLUGIN_CLASS: &str = "app.zubinli.lifeledger.backup";
pub const BACKUP_CANCELLED_ERROR: &str = "backup-cancelled";

pub struct BackupHandle(pub(crate) Mutex<Option<PluginHandle<Wry>>>);

fn plugin_handle(state: &State<'_, BackupHandle>) -> Result<PluginHandle<Wry>, String> {
    state
        .0
        .lock()
        .map_err(|_| "backup plugin unavailable".to_string())?
        .clone()
        .ok_or_else(|| "backup plugin unavailable".to_string())
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PickResponse {
    cancelled: bool,
    uri: Option<String>,
    display_name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct OpenHandleResponse {
    handle: i32,
}

#[derive(Debug, Deserialize)]
struct DocumentLengthResponse {
    length: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct PickExportPayload<'a> {
    file_name: &'a str,
    mime_type: &'a str,
}

#[derive(Debug, Serialize)]
struct UriPayload<'a> {
    uri: &'a str,
}

#[derive(Debug, Serialize)]
struct WriteChunkPayload<'a> {
    handle: i32,
    data: &'a str,
}

#[derive(Debug, Serialize)]
struct HandlePayload {
    handle: i32,
}

#[derive(Debug, Serialize)]
struct ReadChunkPayload {
    handle: i32,
    max_bytes: i32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickImportResponse {
    pub cancelled: bool,
    pub uri: Option<String>,
    pub display_name: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct PickExportResponse {
    pub cancelled: bool,
    pub uri: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct IoHandleResponse {
    pub handle: i32,
}

#[derive(Debug, Serialize)]
pub struct DocumentLength {
    pub length: u64,
}

#[derive(Debug, Serialize)]
pub struct WriteChunkResponse {
    pub written: usize,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct ReadChunkResponse {
    pub done: bool,
    pub data: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct CloseIoResponse {
    pub checksum: String,
    pub length: Option<u64>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct RingerModeResponse {
    pub mode: String,
    pub silent: bool,
}

#[derive(Debug, Serialize)]
struct BackEnabledPayload {
    enabled: bool,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct BackEnabledResponse {
    pub enabled: bool,
}

#[derive(Debug, Deserialize)]
struct WriteChunkRaw {
    written: Option<u64>,
}

#[tauri::command]
pub async fn android_pick_import(backup: State<'_, BackupHandle>) -> Result<PickImportResponse, String> {
    let handle = plugin_handle(&backup)?;
    let response = handle
        .run_mobile_plugin_async::<PickResponse>("pickImport", ())
        .await
        .map_err(|e| e.to_string())?;
    Ok(PickImportResponse {
        cancelled: response.cancelled,
        uri: response.uri,
        display_name: response.display_name,
    })
}

#[tauri::command]
pub async fn android_pick_export(
    backup: State<'_, BackupHandle>,
    file_name: String,
    mime_type: String,
) -> Result<PickExportResponse, String> {
    let handle = plugin_handle(&backup)?;
    let payload = PickExportPayload {
        file_name: &file_name,
        mime_type: &mime_type,
    };
    let response = handle
        .run_mobile_plugin_async::<PickResponse>("pickExport", payload)
        .await
        .map_err(|e| e.to_string())?;
    Ok(PickExportResponse {
        cancelled: response.cancelled,
        uri: response.uri,
    })
}

#[tauri::command]
pub async fn android_document_length(backup: State<'_, BackupHandle>, uri: String) -> Result<DocumentLength, String> {
    let handle = plugin_handle(&backup)?;
    let response = handle
        .run_mobile_plugin_async::<DocumentLengthResponse>("documentLength", UriPayload { uri: &uri })
        .await
        .map_err(|e| e.to_string())?;
    Ok(DocumentLength {
        length: response.length,
    })
}

#[tauri::command]
pub async fn android_backup_open_write(backup: State<'_, BackupHandle>, uri: String) -> Result<IoHandleResponse, String> {
    let handle = plugin_handle(&backup)?;
    let response = handle
        .run_mobile_plugin_async::<OpenHandleResponse>("openWrite", UriPayload { uri: &uri })
        .await
        .map_err(|e| e.to_string())?;
    Ok(IoHandleResponse {
        handle: response.handle,
    })
}

#[tauri::command]
pub async fn android_backup_write_chunk(
    backup: State<'_, BackupHandle>,
    handle: i32,
    data: String,
) -> Result<WriteChunkResponse, String> {
    let plugin = plugin_handle(&backup)?;
    let response = plugin
        .run_mobile_plugin_async::<WriteChunkRaw>("writeChunk", WriteChunkPayload { handle, data: &data })
        .await
        .map_err(|e| e.to_string())?;
    Ok(WriteChunkResponse {
        written: response.written.unwrap_or(0) as usize,
    })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CloseWritePayload {
    handle: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    expected_length: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    checksum: Option<String>,
}

#[tauri::command]
pub async fn android_backup_close_write(
    backup: State<'_, BackupHandle>,
    handle: i32,
    expected_length: Option<u64>,
    checksum: Option<String>,
) -> Result<CloseIoResponse, String> {
    let plugin = plugin_handle(&backup)?;
    plugin
        .run_mobile_plugin_async::<CloseIoResponse>("closeWrite", CloseWritePayload { handle, expected_length, checksum })
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn android_backup_open_read(backup: State<'_, BackupHandle>, uri: String) -> Result<IoHandleResponse, String> {
    let handle = plugin_handle(&backup)?;
    let response = handle
        .run_mobile_plugin_async::<OpenHandleResponse>("openRead", UriPayload { uri: &uri })
        .await
        .map_err(|e| e.to_string())?;
    Ok(IoHandleResponse {
        handle: response.handle,
    })
}

#[tauri::command]
pub async fn android_backup_read_chunk(
    backup: State<'_, BackupHandle>,
    handle: i32,
    max_bytes: Option<i32>,
) -> Result<ReadChunkResponse, String> {
    let plugin = plugin_handle(&backup)?;
    plugin
        .run_mobile_plugin_async::<ReadChunkResponse>(
            "readChunk",
            ReadChunkPayload {
                handle,
                max_bytes: max_bytes.unwrap_or(65536),
            },
        )
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn android_backup_close_read(backup: State<'_, BackupHandle>, handle: i32) -> Result<CloseIoResponse, String> {
    let plugin = plugin_handle(&backup)?;
    plugin
        .run_mobile_plugin_async::<CloseIoResponse>("closeRead", HandlePayload { handle })
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn android_get_ringer_mode(backup: State<'_, BackupHandle>) -> Result<RingerModeResponse, String> {
    let plugin = plugin_handle(&backup)?;
    plugin
        .run_mobile_plugin_async::<RingerModeResponse>("getRingerMode", ())
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn android_set_back_enabled(backup: State<'_, BackupHandle>, enabled: bool) -> Result<BackEnabledResponse, String> {
    let plugin = plugin_handle(&backup)?;
    plugin
        .run_mobile_plugin_async::<BackEnabledResponse>("setBackEnabled", BackEnabledPayload { enabled })
        .await
        .map_err(|e| e.to_string())
}

#[derive(Debug, Serialize)]
struct SystemBarsPayload {
    dark: bool,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct SystemBarsResponse {
    pub dark: bool,
}

#[tauri::command]
pub async fn android_set_system_bars(backup: State<'_, BackupHandle>, dark: bool) -> Result<SystemBarsResponse, String> {
    let plugin = plugin_handle(&backup)?;
    plugin
        .run_mobile_plugin_async::<SystemBarsResponse>("setSystemBars", SystemBarsPayload { dark })
        .await
        .map_err(|e| e.to_string())
}

pub fn plugin() -> tauri::plugin::TauriPlugin<Wry> {
    tauri::plugin::Builder::new(PLUGIN_NAME)
        // On every page load. A one-shot window.eval() in app setup runs before the page exists and is lost.
        .js_init_script(ANDROID_INIT_SCRIPT.to_string())
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            {
                let handle = api
                    .register_android_plugin(PLUGIN_CLASS, "BackupPlugin")
                    .map_err(|e| e.to_string())?;
                app.manage(BackupHandle(Mutex::new(Some(handle))));
            }
            #[cfg(not(target_os = "android"))]
            {
                let _ = (app, api);
            }
            Ok(())
        })
        .build()
}

pub const ANDROID_INIT_SCRIPT: &str = r#"
window.LifeLedgerAndroidBackup = {
  pickImport: () => window.__TAURI__.core.invoke("android_pick_import"),
  pickExport: (fileName, mimeType) => window.__TAURI__.core.invoke("android_pick_export", { fileName, mimeType }),
  documentLength: uri => window.__TAURI__.core.invoke("android_document_length", { uri }),
  openWrite: uri => window.__TAURI__.core.invoke("android_backup_open_write", { uri }),
  writeChunk: (handle, data) => window.__TAURI__.core.invoke("android_backup_write_chunk", { handle, data }),
  closeWrite: (handle, expectedLength, checksum) => window.__TAURI__.core.invoke("android_backup_close_write", { handle, expectedLength, checksum }),
  openRead: uri => window.__TAURI__.core.invoke("android_backup_open_read", { uri }),
  readChunk: (handle, maxBytes) => window.__TAURI__.core.invoke("android_backup_read_chunk", { handle, maxBytes }),
  closeRead: handle => window.__TAURI__.core.invoke("android_backup_close_read", { handle }),
  setSystemBars: dark => window.__TAURI__.core.invoke("android_set_system_bars", { dark: Boolean(dark) }),
  getRingerMode: () => window.__TAURI__.core.invoke("android_get_ringer_mode"),
  setBackEnabled: enabled => window.__TAURI__.core.invoke("android_set_back_enabled", { enabled: Boolean(enabled) }),
};
"#;