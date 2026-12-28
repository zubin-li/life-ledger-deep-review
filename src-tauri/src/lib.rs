// Desktop (menus, windows, file dialogs, updater) stays in this module so Android
// does not compile it. Behavior on macOS is the same entry `main` already calls.
#[cfg(desktop)]
mod desktop {
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::Duration;
use tauri::{
    ipc::{InvokeBody, Request, Response},
    menu::{AboutMetadata, MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder},
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};
use url::Url;

const MAX_JSON_IMPORT_BYTES: u64 = 50 * 1024 * 1024; // = web MAX_IMPORT_BYTES (ARCH-7)
const MAX_BINARY_IMPORT_BYTES: u64 = 160 * 1024 * 1024;
const BACKUP_FILENAME_HEADER: &str = "x-life-ledger-filename";
const BACKUP_CANCELLED_ERROR: &str = "backup-cancelled";
const UNSUPPORTED_FILE_TYPE_ERROR: &str = "unsupported-file-type";
const OPEN_FILE_FRAME_VERSION: u8 = 1;
const DEFAULT_LLMEDIA_FILENAME: &str = "life-ledger-media-backup.llmedia";
const LAST_WORKSPACE_FILE: &str = "last-workspace.txt";
const MENU_EVENT: &str = "menu://action";
/// The cloud window says it is Safari: Google refuses OAuth sign-in in embedded web views it does not recognise,
/// and Cloudflare's login page is written for real browsers. Same engine (WebKit), so the claim is true in practice.
const SAFARI_UA: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15";
/// Cloudflare Access ends the session on this path of the deployment itself (all Access apps, cookie cleared).
const ACCESS_LOGOUT_PATH: &str = "/cdn-cgi/access/logout";
/// Menu language last reported by the page, so the menu can be rebuilt when the cloud window opens or closes.
static MENU_LANG: Mutex<String> = Mutex::new(String::new());
/// The deployment the cloud window was last opened with. Sign-out follows the window, not the remembered
/// workspace, which may be "local" or forgotten while the cloud window is still open (M7-6).
static CLOUD_URL: Mutex<String> = Mutex::new(String::new());
/// Origins (as capability patterns) given the cloud shell in this run, and the one that is current. Tauri cannot
/// revoke a capability, so an origin that is no longer current must not load in the cloud window again (M7-15).
static GRANTED_CLOUD: Mutex<Vec<String>> = Mutex::new(Vec::new());
static CURRENT_CLOUD: Mutex<String> = Mutex::new(String::new());
/// Trailing debounce window for coalescing Moved/Resized bursts (e.g. a drag) into one write.
const WINDOW_STATE_DEBOUNCE: Duration = Duration::from_millis(300);

/// Parses the flat "x:y:width:height" window-state format written by `flush_window_state`.
/// Values are always logical (DPI-independent) pixels.
fn parse_window_state(contents: &str) -> Option<(f64, f64, f64, f64)> {
    let mut parts = contents.trim().split(':');
    let x: f64 = parts.next()?.parse().ok()?;
    let y: f64 = parts.next()?.parse().ok()?;
    let width: f64 = parts.next()?.parse().ok()?;
    let height: f64 = parts.next()?.parse().ok()?;
    if parts.next().is_some() || width <= 0.0 || height <= 0.0 {
        return None;
    }
    Some((x, y, width, height))
}

/// Converts a physical window position/size pair (what the OS reports) into logical,
/// DPI-independent units at the given scale factor — the same units `WebviewWindowBuilder`'s
/// `position`/`inner_size` expect. Saving physical values but restoring them as logical would
/// misplace/mis-size the window on any Retina or mixed-DPI display.
fn physical_to_logical(position: PhysicalPosition<i32>, size: PhysicalSize<u32>, scale_factor: f64) -> (f64, f64, f64, f64) {
    let logical_position = position.to_logical::<f64>(scale_factor);
    let logical_size = size.to_logical::<f64>(scale_factor);
    (logical_position.x, logical_position.y, logical_size.width, logical_size.height)
}

static WINDOW_STATE_DIR: OnceLock<Option<PathBuf>> = OnceLock::new();

/// Resolves and creates the window-state directory exactly once for the process lifetime, so
/// no directory I/O ever happens on the Moved/Resized event-delivery (drag/resize) hot path.
fn window_state_dir(app: &AppHandle) -> Option<PathBuf> {
    WINDOW_STATE_DIR
        .get_or_init(|| {
            let dir = app.path().app_data_dir().ok()?;
            fs::create_dir_all(&dir).ok()?;
            Some(dir)
        })
        .clone()
}

fn window_state_path(app: &AppHandle, label: &str) -> Option<PathBuf> {
    window_state_dir(app).map(|dir| dir.join(format!("window-state-{label}.txt")))
}

fn load_window_state(app: &AppHandle, label: &str) -> Option<(f64, f64, f64, f64)> {
    let path = window_state_path(app, label)?;
    let contents = fs::read_to_string(path).ok()?;
    parse_window_state(&contents)
}

fn flush_window_state(app: &AppHandle, label: &str, geometry: (f64, f64, f64, f64)) {
    let Some(path) = window_state_path(app, label) else {
        return;
    };
    let contents = format!("{}:{}:{}:{}", geometry.0, geometry.1, geometry.2, geometry.3);
    let _ = fs::write(path, contents);
}

#[derive(Default)]
struct PendingWindowState {
    generation: u64,
    geometry: Option<(f64, f64, f64, f64)>,
}

/// Takes the pending geometry only if `generation` is still the latest one queued (i.e. no
/// newer update arrived while this write was waiting out the debounce) — otherwise a fresher
/// write has already superseded it, so this one does nothing and returns `None`.
fn commit_if_current(pending: &Mutex<PendingWindowState>, generation: u64) -> Option<(f64, f64, f64, f64)> {
    let mut state = pending.lock().unwrap();
    if state.generation != generation {
        return None;
    }
    state.geometry.take()
}

/// Unconditionally takes whatever geometry is pending and invalidates any in-flight debounced
/// writer, for a final synchronous flush on window close.
fn take_pending_geometry(pending: &Mutex<PendingWindowState>) -> Option<(f64, f64, f64, f64)> {
    let mut state = pending.lock().unwrap();
    state.generation += 1;
    state.geometry.take()
}

/// Records the latest geometry and schedules a debounced write on a short-lived background
/// thread, so a Moved/Resized burst (dragging or resizing) coalesces into a single filesystem
/// write instead of one per event. The spawned thread only holds plain data (an `AppHandle`,
/// a label, and the geometry) — never the `WebviewWindow` itself — so it cannot keep the
/// native window alive.
fn queue_window_state_write(app: &AppHandle, label: &str, pending: &Arc<Mutex<PendingWindowState>>, geometry: (f64, f64, f64, f64)) {
    let generation = {
        let mut state = pending.lock().unwrap();
        state.generation += 1;
        state.geometry = Some(geometry);
        state.generation
    };
    let app_handle = app.clone();
    let label = label.to_string();
    let pending = pending.clone();
    thread::spawn(move || {
        thread::sleep(WINDOW_STATE_DEBOUNCE);
        if let Some(geometry) = commit_if_current(&pending, generation) {
            flush_window_state(&app_handle, &label, geometry);
        }
    });
}

/// Persists position/size (debounced, off the event-delivery thread) on every move or resize,
/// and (for local/cloud windows only) re-shows and focuses the launcher once this window is
/// destroyed — flushing any not-yet-written geometry synchronously first.
fn watch_window_lifecycle(app: &AppHandle, window: &WebviewWindow, restore_launcher_on_close: bool) {
    let app_handle = app.clone();
    let tracked_window = window.clone();
    let label = window.label().to_string();
    let pending: Arc<Mutex<PendingWindowState>> = Arc::default();
    window.on_window_event(move |event| match event {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
            let (Ok(scale_factor), Ok(position), Ok(size)) = (
                tracked_window.scale_factor(),
                tracked_window.outer_position(),
                tracked_window.inner_size(),
            ) else {
                return;
            };
            let geometry = physical_to_logical(position, size, scale_factor);
            queue_window_state_write(&app_handle, &label, &pending, geometry);
        }
        WindowEvent::Destroyed => {
            if let Some(geometry) = take_pending_geometry(&pending) {
                flush_window_state(&app_handle, &label, geometry);
            }
            // Only an existing start window is shown here: building one while the app quits could keep it open.
            if restore_launcher_on_close {
                if let Some(launcher) = app_handle.get_webview_window("launcher") {
                    let _ = launcher.show();
                    let _ = launcher.set_focus();
                }
            }
        }
        _ => {}
    });
}

/// The start window. Built at launch and again if it was closed, so "Switch mode" and the Dock can always
/// bring it back (M7-8).
fn create_launcher(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    let mut builder = WebviewWindowBuilder::new(app, "launcher", WebviewUrl::App("launcher.html".into()))
        .title("Life Ledger")
        .min_inner_size(700.0, 620.0);

    #[cfg(target_os = "macos")]
    {
        builder = builder
            .title_bar_style(tauri::TitleBarStyle::Overlay)
            .hidden_title(true)
            .traffic_light_position(tauri::LogicalPosition::new(20.0, 28.0));
    }

    builder = match load_window_state(app, "launcher") {
        Some((x, y, width, height)) => builder.position(x, y).inner_size(width.max(700.0), height.max(620.0)),
        None => builder.inner_size(900.0, 760.0),
    };

    let window = builder.build()?;
    watch_window_lifecycle(app, &window, false);
    Ok(window)
}

fn show_launcher(app: &AppHandle) {
    let launcher = app.get_webview_window("launcher").or_else(|| create_launcher(app).ok());
    if let Some(launcher) = launcher {
        let _ = launcher.show();
        let _ = launcher.set_focus();
    }
}

/// Settings → "Switch to local / sync mode": forget the remembered workspace (so the next start asks again)
/// and bring back the start window. The current window stays open until the user picks.
#[tauri::command]
fn switch_workspace(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if from_stale_cloud_page(&window) {
        return Err(STALE_CLOUD_PAGE.into());
    }
    let removed = last_workspace_path(&app).map_or(Ok(()), |path| remove_remembered(&path));
    if removed.is_err() {
        // the Settings page ignores the result, so say it here (M7-9)
        show_alert(window, menu_label(&current_menu_language(), "switch_failed").into());
    }
    show_launcher(&app);
    removed
}

/// Removes the remembered workspace. Already gone counts as done; any other failure is reported (M7-9).
fn remove_remembered(path: &std::path::Path) -> Result<(), String> {
    match fs::remove_file(path) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

/// "Forget" drops a remembered cloud address only; a remembered local workspace stays.
fn forget_cloud(path: &std::path::Path) -> Result<(), String> {
    match fs::read_to_string(path) {
        Ok(saved) if !matches!(classify_workspace(&saved), Some(Workspace::Cloud(_))) => Ok(()),
        // unreadable is not the same as forgotten
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => remove_remembered(path),
    }
}

fn hide_launcher(app: &AppHandle) {
    if let Some(launcher) = app.get_webview_window("launcher") {
        let _ = launcher.hide();
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum Workspace {
    Local,
    Cloud(String),
}

fn classify_workspace(raw: &str) -> Option<Workspace> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    if trimmed == "local" {
        return Some(Workspace::Local);
    }
    validate_cloud_url(trimmed)
        .ok()
        .map(|url| Workspace::Cloud(url.to_string()))
}

fn last_workspace_path(app: &AppHandle) -> Option<PathBuf> {
    window_state_dir(app).map(|dir| dir.join(LAST_WORKSPACE_FILE))
}

fn save_last_workspace(app: &AppHandle, workspace: &Workspace) {
    let Some(path) = last_workspace_path(app) else {
        return;
    };
    let contents = match workspace {
        Workspace::Local => "local".to_string(),
        Workspace::Cloud(url) => url.clone(),
    };
    let _ = fs::write(path, contents);
}

fn load_last_workspace(app: &AppHandle) -> Option<Workspace> {
    let path = last_workspace_path(app)?;
    let contents = fs::read_to_string(path).ok()?;
    classify_workspace(&contents)
}

fn focused_main_window(app: &AppHandle) -> Option<WebviewWindow> {
    let local = app.get_webview_window("local");
    let cloud = app.get_webview_window("cloud");
    let focused = |w: &Option<WebviewWindow>| w.as_ref().is_some_and(|w| w.is_focused().unwrap_or(false));
    if focused(&cloud) {
        return cloud;
    }
    if focused(&local) {
        return local;
    }
    local.or(cloud)
}

fn emit_menu_action(app: &AppHandle, action: &str) {
    if action == "cloud:signout" {
        sign_out_of_cloud(app);
        return;
    }
    if action == "workspace:switch" {
        show_launcher(app);
        return;
    }
    if let Some(window) = focused_main_window(app) {
        // that window only: a plain emit reaches every window (M7-7)
        let _ = window.emit_to(window.label(), MENU_EVENT, action);
    }
}

fn menu_action_for_id(id: &str) -> Option<&'static str> {
    match id {
        "settings" => Some("settings"),
        "new_habit" => Some("new-habit"),
        "export_backup" => Some("export"),
        "import_backup" => Some("import"),
        "workspace_switch" => Some("workspace:switch"),
        "cloud_sign_out" => Some("cloud:signout"),
        "view_today" => Some("view:today"),
        "view_week" => Some("view:week"),
        "view_longrange" => Some("view:longrange"),
        "view_timeline" => Some("view:timeline"),
        "view_insights" => Some("view:insights"),
        "view_review" => Some("view:review"),
        "view_ledger" => Some("view:ledger"),
        "view_habits" => Some("view:habits"),
        "sidebar_toggle" => Some("sidebar:toggle"),
        "date_today" => Some("date:today"),
        "date_prev" => Some("date:prev"),
        "date_next" => Some("date:next"),
        _ => None,
    }
}

/// Menu titles for the app languages (zh / en / de); the frontend calls `set_menu_language` on load and on change.
fn menu_label(lang: &str, key: &str) -> &'static str {
    let row: [&'static str; 3] = match key {
        "about" => ["关于 Life Ledger", "About Life Ledger", "Über Life Ledger"],
        "check_updates" => ["检查更新…", "Check for Updates…", "Nach Updates suchen …"],
        "settings" => ["设置…", "Settings…", "Einstellungen …"],
        "services" => ["服务", "Services", "Dienste"],
        "hide" => ["隐藏 Life Ledger", "Hide Life Ledger", "Life Ledger ausblenden"],
        "hide_others" => ["隐藏其他", "Hide Others", "Andere ausblenden"],
        "show_all" => ["全部显示", "Show All", "Alle einblenden"],
        "quit" => ["退出 Life Ledger", "Quit Life Ledger", "Life Ledger beenden"],
        "file" => ["文件", "File", "Ablage"],
        "new_habit" => ["新增习惯", "New Habit", "Neue Gewohnheit"],
        "export_backup" => ["导出备份…", "Export Backup…", "Backup exportieren …"],
        "import_backup" => ["导入备份…", "Import Backup…", "Backup importieren …"],
        "workspace_switch" => ["切换工作区…", "Switch Workspace…", "Arbeitsbereich wechseln …"],
        "cloud_sign_out" => ["退出云端登录", "Sign Out of Cloud", "Von der Cloud abmelden"],
        "switch_failed" => [
            "无法清除记住的工作区，下次启动时可能仍会打开它。",
            "Couldn't clear the remembered workspace, so the next start may still open it.",
            "Der gemerkte Arbeitsbereich konnte nicht gelöscht werden. Beim nächsten Start wird er eventuell wieder geöffnet.",
        ],
        "close" => ["关闭窗口", "Close Window", "Fenster schließen"],
        "edit" => ["编辑", "Edit", "Bearbeiten"],
        "undo" => ["撤销", "Undo", "Widerrufen"],
        "redo" => ["重做", "Redo", "Wiederholen"],
        "cut" => ["剪切", "Cut", "Ausschneiden"],
        "copy" => ["拷贝", "Copy", "Kopieren"],
        "paste" => ["粘贴", "Paste", "Einsetzen"],
        "select_all" => ["全选", "Select All", "Alles auswählen"],
        "view" => ["显示", "View", "Darstellung"],
        "view_today" => ["今日", "Today", "Heute"],
        "view_week" => ["本周", "Week", "Woche"],
        "view_longrange" => ["长期", "Horizon", "Horizont"],
        "view_timeline" => ["时间轴", "Timeline", "Zeitleiste"],
        "view_insights" => ["洞见", "Insights", "Einblicke"],
        "view_review" => ["复盘", "Review", "Rückblick"],
        "view_ledger" => ["记账", "Money", "Geld"],
        "view_habits" => ["习惯设置", "Habits", "Gewohnheiten"],
        "sidebar_toggle" => ["显示或隐藏边栏", "Show or Hide Sidebar", "Seitenleiste ein-/ausblenden"],
        "date_today" => ["回到今天", "Go to Today", "Zu heute"],
        "date_prev" => ["上一天 / 上一页", "Previous", "Zurück"],
        "date_next" => ["下一天 / 下一页", "Next", "Weiter"],
        "fullscreen" => ["进入全屏幕", "Enter Full Screen", "Vollbildmodus"],
        "window" => ["窗口", "Window", "Fenster"],
        "minimize" => ["最小化", "Minimize", "Im Dock ablegen"],
        "zoom" => ["缩放", "Zoom", "Zoomen"],
        "bring_all_to_front" => ["前置全部窗口", "Bring All to Front", "Alle nach vorne bringen"],
        "help" => ["帮助", "Help", "Hilfe"],
        "help_guide" => ["Life Ledger 使用指南", "Life Ledger Guide", "Life Ledger Anleitung"],
        "help_whats_new" => ["更新说明", "What's New", "Neuigkeiten"],
        _ => ["", "", ""],
    };
    match lang {
        "zh" => row[0],
        "de" => row[2],
        _ => row[1],
    }
}

fn build_app_menu(app: &AppHandle, lang: &str) -> Result<tauri::menu::Menu<tauri::Wry>, tauri::Error> {
    let t = |key: &str| menu_label(lang, key);
    let item = |id: &str, accel: Option<&str>| {
        let builder = MenuItemBuilder::with_id(id, t(id));
        match accel {
            Some(a) => builder.accelerator(a).build(app),
            None => builder.build(app),
        }
    };
    let about = PredefinedMenuItem::about(
        app,
        Some(t("about")),
        Some(AboutMetadata {
            name: Some(app.package_info().name.clone()),
            version: Some(app.package_info().version.to_string()),
            ..Default::default()
        }),
    )?;
    let app_menu = SubmenuBuilder::new(app, "Life Ledger")
        .item(&about)
        .item(&item("check_updates", None)?)
        .separator()
        .item(&item("settings", Some("CmdOrCtrl+,"))?)
        .separator()
        .item(&PredefinedMenuItem::services(app, Some(t("services")))?)
        .separator()
        .item(&PredefinedMenuItem::hide(app, Some(t("hide")))?)
        .item(&PredefinedMenuItem::hide_others(app, Some(t("hide_others")))?)
        .item(&PredefinedMenuItem::show_all(app, Some(t("show_all")))?)
        .separator()
        .item(&PredefinedMenuItem::quit(app, Some(t("quit")))?)
        .build()?;

    let file_menu = SubmenuBuilder::new(app, t("file"))
        .item(&item("new_habit", Some("CmdOrCtrl+N"))?)
        .separator()
        .item(&item("import_backup", Some("CmdOrCtrl+O"))?)
        .item(&item("export_backup", Some("CmdOrCtrl+Shift+E"))?)
        .separator()
        .item(&item("workspace_switch", None)?)
        .item(&MenuItemBuilder::with_id("cloud_sign_out", t("cloud_sign_out")).enabled(app.get_webview_window("cloud").is_some()).build(app)?)
        .separator()
        .item(&PredefinedMenuItem::close_window(app, Some(t("close")))?)
        .build()?;

    let edit_menu = SubmenuBuilder::new(app, t("edit"))
        .item(&PredefinedMenuItem::undo(app, Some(t("undo")))?)
        .item(&PredefinedMenuItem::redo(app, Some(t("redo")))?)
        .separator()
        .item(&PredefinedMenuItem::cut(app, Some(t("cut")))?)
        .item(&PredefinedMenuItem::copy(app, Some(t("copy")))?)
        .item(&PredefinedMenuItem::paste(app, Some(t("paste")))?)
        .item(&PredefinedMenuItem::select_all(app, Some(t("select_all")))?)
        .build()?;

    let mut view_menu = SubmenuBuilder::new(app, t("view"))
        .item(&item("view_today", Some("CmdOrCtrl+1"))?)
        .item(&item("view_week", Some("CmdOrCtrl+2"))?)
        .item(&item("view_longrange", Some("CmdOrCtrl+3"))?)
        .item(&item("view_timeline", Some("CmdOrCtrl+4"))?)
        .item(&item("view_ledger", Some("CmdOrCtrl+5"))?)
        .item(&item("view_review", Some("CmdOrCtrl+6"))?)
        .item(&item("view_habits", Some("CmdOrCtrl+7"))?);
    // Insights needs the cloud (AI); the local workspace hides the page, so the menu hides it too.
    if app.get_webview_window("cloud").is_some() {
        view_menu = view_menu.item(&item("view_insights", Some("CmdOrCtrl+8"))?);
    }
    let view_menu = view_menu
        .separator()
        .item(&item("date_today", Some("CmdOrCtrl+T"))?)
        .item(&item("date_prev", Some("CmdOrCtrl+["))?)
        .item(&item("date_next", Some("CmdOrCtrl+]"))?)
        .separator()
        .item(&item("sidebar_toggle", Some("Ctrl+CmdOrCtrl+S"))?)
        .item(&PredefinedMenuItem::fullscreen(app, Some(t("fullscreen")))?)
        .build()?;

    let window_menu = SubmenuBuilder::new(app, t("window"))
        .item(&PredefinedMenuItem::minimize(app, Some(t("minimize")))?)
        .item(&PredefinedMenuItem::maximize(app, Some(t("zoom")))?)
        .separator()
        .item(&PredefinedMenuItem::bring_all_to_front(app, Some(t("bring_all_to_front")))?)
        .build()?;
    // AppKit then lists the open windows here and adds the menu search field to Help.
    #[cfg(target_os = "macos")]
    window_menu.set_as_windows_menu_for_nsapp()?;

    let help_menu = SubmenuBuilder::new(app, t("help"))
        .item(&item("help_guide", None)?)
        .item(&item("help_whats_new", None)?)
        .build()?;
    #[cfg(target_os = "macos")]
    help_menu.set_as_help_menu_for_nsapp()?;

    MenuBuilder::new(app)
        .items(&[&app_menu, &file_menu, &edit_menu, &view_menu, &window_menu, &help_menu])
        .build()
}

/// Help menu targets (opened in the default browser).
fn help_url(id: &str, lang: &str) -> Option<String> {
    let repo = "https://github.com/zubin-li/life-ledger-deep-review";
    match id {
        "help_guide" => Some(match lang {
            "zh" => format!("{repo}/blob/main/README.zh-CN.md"),
            "de" => format!("{repo}/blob/main/README.de-DE.md"),
            _ => format!("{repo}#readme"),
        }),
        "help_whats_new" => Some(format!("{repo}/releases")),
        _ => None,
    }
}

/// The frontend reports its language so the menu bar speaks it too.
#[tauri::command]
fn set_menu_language(app: AppHandle, window: WebviewWindow, lang: String) -> Result<(), String> {
    if from_stale_cloud_page(&window) {
        return Err(STALE_CLOUD_PAGE.into());
    }
    let lang = match lang.as_str() {
        "zh" | "de" => lang,
        _ => "en".to_string(),
    };
    {
        let mut current = MENU_LANG.lock().unwrap();
        // the page re-reports its language on every render; rebuilding the whole native menu each time stalls the main thread
        if *current == lang {
            return Ok(());
        }
        *current = lang;
    }
    refresh_menu(&app);
    Ok(())
}

/// Rebuilds the menu bar in the last reported language (e.g. "Sign Out of Cloud" follows the cloud window).
fn refresh_menu(app: &AppHandle) {
    let lang = MENU_LANG.lock().unwrap().clone();
    if let Ok(menu) = build_app_menu(app, if lang.is_empty() { "en" } else { &lang }) {
        let _ = app.set_menu(menu);
    }
}

/// Ends the Cloudflare Access session; when the logout page has loaded, `mac_window` sends the window back to
/// the deployment, which then shows the email-code login again.
fn sign_out_of_cloud(app: &AppHandle) {
    let Some(window) = app.get_webview_window("cloud") else { return };
    let Some(url) = logout_url(&CLOUD_URL.lock().unwrap()) else { return };
    let _ = window.navigate(url);
}

fn logout_url(cloud_url: &str) -> Option<Url> {
    let mut url = validate_cloud_url(cloud_url).ok()?;
    url.set_path(ACCESS_LOGOUT_PATH);
    url.set_query(None);
    url.set_fragment(None);
    Some(url)
}

/// Public setup guide (Cloudflare Access with email codes), in the launcher's language.
#[tauri::command]
fn open_setup_guide(lang: String) -> Result<(), String> {
    let file = if lang == "zh" { "macos-cloud.zh-CN.md" } else { "macos-cloud.md" };
    let url = format!("https://github.com/zubin-li/life-ledger-deep-review/blob/main/docs/{file}");
    std::process::Command::new("/usr/bin/open").arg(url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[tauri::command]
fn forget_workspace(app: AppHandle) -> Result<(), String> {
    last_workspace_path(&app).map_or(Ok(()), |path| forget_cloud(&path))
}

#[cfg(all(feature = "qa", target_os = "macos"))]
mod qa;
mod updates;

pub(crate) fn current_menu_language() -> String {
    MENU_LANG.lock().unwrap().clone()
}

/// Menu / Settings → "Check for Updates…" (the sheet answers even when the app is up to date).
#[tauri::command]
fn check_for_updates(app: AppHandle) {
    tauri::async_runtime::spawn(updates::check(app, true));
}

/// Mac glue injected into the app's own windows (local page and the user's cloud deployment).
/// The web page never contains it; it only fits the unchanged web design into a Mac window.
const MAC_SHELL_JS: &str = include_str!("../../desktop/mac/shell.js");
const MAC_SHELL_CSS: &str = include_str!("../../desktop/mac/shell.css");

fn mac_shell_script() -> String {
    #[cfg(all(feature = "qa", target_os = "macos"))]
    let qa = if std::env::var("LL_QA_CLOUD").is_ok() { qa::QA_CLOUD_SCRIPT } else { qa::QA_SCRIPT };
    #[cfg(not(all(feature = "qa", target_os = "macos")))]
    let qa = "";
    // `{:?}` gives a double-quoted, escaped literal; the CSS is plain ASCII/UTF-8 text, so it is valid JavaScript.
    format!(
        "{}\n(()=>{{if(window.top!==window)return;const s=document.createElement('style');s.id='ll-mac-shell';s.textContent={:?};const put=()=>{{const r=document.head||document.documentElement;if(!r)return false;r.appendChild(s);return true}};if(!put())new MutationObserver((_,o)=>{{if(put())o.disconnect()}}).observe(document,{{childList:true,subtree:true}})}})();\n{}",
        qa, MAC_SHELL_CSS, MAC_SHELL_JS
    )
}

/// Traffic lights sit inside the web sidebar card (card at 16,16; buttons 14 pt, 20 pt apart, so the group is 54 pt wide).
/// They never move (like Finder/Notes): shell.css makes the collapsed rail 88 pt wide so the group sits centred in it
/// with 17 pt on each side and 17 pt above, instead of hanging over the card's right edge (user 11/15).
const TRAFFIC_LIGHTS: (f64, f64) = (33.0, 41.0);

/// Hidden title bar, lights in the sidebar card, hidden until the page paints (no white flash).
fn mac_window<'a, R: tauri::Runtime, M: tauri::Manager<R>>(
    builder: WebviewWindowBuilder<'a, R, M>,
) -> WebviewWindowBuilder<'a, R, M> {
    let builder = builder
        .visible(false)
        .initialization_script(mac_shell_script())
        // Backups and photo exports are <a download> links; without a handler WebKit drops them silently.
        // wry saves to ~/Downloads under a free name ("name (1).json"), like Safari.
        .on_download(|_, _| true)
        .on_page_load(|window, payload| {
            // QA build only: record every page the window loads (origin + path, no query) to $LL_QA_NAV.
            #[cfg(all(feature = "qa", target_os = "macos"))]
            if let Ok(path) = std::env::var("LL_QA_NAV") {
                let u = payload.url();
                let line = format!("{:?} {}://{}{}\n", payload.event(), u.scheme(), u.host_str().unwrap_or(""), u.path());
                let _ = std::fs::OpenOptions::new().create(true).append(true).open(path).and_then(|mut f| std::io::Write::write_all(&mut f, line.as_bytes()));
            }
            // after "Sign Out of Cloud": back to the deployment, which now asks for the email code
            if window.label() == "cloud"
                && payload.event() == tauri::webview::PageLoadEvent::Finished
                && payload.url().path() == ACCESS_LOGOUT_PATH
            {
                let raw = CLOUD_URL.lock().unwrap().clone();
                if let Ok(url) = validate_cloud_url(&raw) {
                    let _ = window.navigate(with_desktop_cloud_flag(url));
                }
            }
        });
    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(TRAFFIC_LIGHTS.0, TRAFFIC_LIGHTS.1));
    builder
}

/// Fallback: show the window even if the page never reported its first paint (e.g. an unreachable cloud URL).
fn show_soon(window: &WebviewWindow) {
    let window = window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(1500));
        let _ = window.show();
    });
}

#[tauri::command]
fn open_local_window(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("local") {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
        save_last_workspace(&app, &Workspace::Local);
        hide_launcher(&app);
        return Ok(());
    }

    let mut builder = mac_window(WebviewWindowBuilder::new(
        &app,
        "local",
        WebviewUrl::App("index.html?mode=local&desktop=tauri-local".into()),
    ))
    .title("Life Ledger")
    .min_inner_size(980.0, 700.0)
    .initialization_script(
        r#"
window.LifeLedgerDesktopBridge = {
  saveBackupJson: (payload) => window.__TAURI__.core.invoke("save_backup_json", { payload }),
  openBackupJson: () => window.__TAURI__.core.invoke("open_backup_json"),
  saveBackupBinary: (bytes, filename) => window.__TAURI__.core.invoke(
    "save_backup_binary",
    bytes,
    { headers: { "X-Life-Ledger-Filename": filename } },
  ),
  openBackupFile: () => window.__TAURI__.core.invoke("open_backup_file"),
};
"#,
    );

    builder = match load_window_state(&app, "local") {
        Some((x, y, width, height)) => builder.position(x, y).inner_size(width.max(980.0), height.max(700.0)),
        None => builder.inner_size(1280.0, 860.0),
    };

    let window = builder.build().map_err(|e| e.to_string())?;
    show_soon(&window);
    watch_window_lifecycle(&app, &window, false);
    save_last_workspace(&app, &Workspace::Local);
    hide_launcher(&app);
    Ok(())
}

fn validate_cloud_url(raw_url: &str) -> Result<Url, String> {
    let url = Url::parse(raw_url.trim()).map_err(|_| "Malformed URL".to_string())?;
    let scheme = url.scheme();
    if scheme == "javascript" || scheme == "data" || scheme == "file" {
        return Err("Forbidden scheme".to_string());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("Credentials are not allowed".to_string());
    }
    if scheme == "https" {
        return Ok(url);
    }
    if scheme == "http" && (url.host_str() == Some("localhost") || url.host_str() == Some("127.0.0.1")) {
        return Ok(url);
    }
    Err("HTTPS is required".to_string())
}

/// Appends `desktop=tauri-cloud` to the URL's query string while preserving any existing
/// query parameters and the fragment (hash), so the shared frontend can detect desktop mode.
fn with_desktop_cloud_flag(mut url: Url) -> Url {
    let retained = url
        .query_pairs()
        .filter(|(key, _)| key != "desktop")
        .map(|(key, value)| (key.into_owned(), value.into_owned()))
        .collect::<Vec<_>>();
    url.query_pairs_mut()
        .clear()
        .extend_pairs(retained)
        .append_pair("desktop", "tauri-cloud");
    url
}

/// URL pattern for the remote capability: exactly the deployment's origin, every path on it.
fn cloud_capability_pattern(url: &Url) -> Option<String> {
    let host = url.host_str()?;
    let port = url.port().map(|p| format!(":{p}")).unwrap_or_default();
    Some(format!("{}://{}{}/*", url.scheme(), host, port))
}

/// The cloud window may load anything except an origin it held shell permissions for earlier in this run (M7-15).
/// Pages without a host (about:blank) and other sites (the Access login, Google sign-in) never had any.
fn cloud_navigation_allowed(url: &Url, current: &str, granted: &[String]) -> bool {
    cloud_capability_pattern(url).is_none_or(|pattern| pattern == current || !granted.contains(&pattern))
}

/// The cloud window shows the user's own deployment; give that origin (only) the shell permissions the local window
/// has, and make it the current one before the window navigates there.
fn grant_cloud_shell(app: &AppHandle, url: &Url) -> Result<(), String> {
    let pattern = cloud_capability_pattern(url).ok_or("URL has no host")?;
    if !GRANTED_CLOUD.lock().unwrap().contains(&pattern) {
        add_cloud_capability(app, &pattern)?;
        GRANTED_CLOUD.lock().unwrap().push(pattern.clone());
    }
    *CURRENT_CLOUD.lock().unwrap() = pattern;
    Ok(())
}

const STALE_CLOUD_PAGE: &str = "Not the current cloud deployment";

/// Second line of M7-15: a page of an earlier deployment can still be on screen without a fresh navigation (WebKit
/// restoring it from the back-forward cache), and its capability cannot be revoked, so the app's own commands
/// refuse it. Only the cloud window is checked; the local window and the launcher are the app's own pages.
fn from_stale_cloud_page(window: &WebviewWindow) -> bool {
    let current = CURRENT_CLOUD.lock().unwrap().clone();
    stale_cloud_page(window.label(), window.url().ok().as_ref(), &current)
}

fn stale_cloud_page(label: &str, page: Option<&Url>, current: &str) -> bool {
    label == "cloud" && page.and_then(cloud_capability_pattern).as_deref() != Some(current)
}

fn add_cloud_capability(app: &AppHandle, pattern: &str) -> Result<(), String> {
    let capability = tauri::ipc::CapabilityBuilder::new(format!("cloud-shell-{pattern}"))
        .remote(pattern.to_string())
        .local(false)
        .window("cloud")
        .permission("core:event:default")
        .permission("core:window:allow-start-dragging")
        .permission("core:window:allow-internal-toggle-maximize")
        .permission("core:window:allow-is-fullscreen")
        .permission("core:window:allow-show")
        // the page's confirm/alert use native sheets, and the menu follows the page language; nothing else of the
        // app (no file access) is reachable from the remote page
        .permission("allow-ask-confirm")
        .permission("allow-show-alert")
        .permission("allow-set-menu-language")
        .permission("allow-switch-workspace")
        .permission("allow-check-for-updates")
        .permission("core:app:allow-version");
    #[cfg(all(feature = "qa", target_os = "macos"))]
    let capability = capability.permission("allow-qa-probe").permission("allow-qa-report").permission("allow-qa-sign-out");
    app.add_capability(capability).map_err(|e| e.to_string())
}

fn remember_cloud(app: &AppHandle, raw_url: &str) {
    let url = raw_url.trim().to_string();
    *CLOUD_URL.lock().unwrap() = url.clone();
    save_last_workspace(app, &Workspace::Cloud(url));
}

#[tauri::command]
fn open_cloud_window(app: AppHandle, raw_url: String) -> Result<(), String> {
    let normalized = with_desktop_cloud_flag(validate_cloud_url(&raw_url)?);
    grant_cloud_shell(&app, &normalized)?;
    if let Some(window) = app.get_webview_window("cloud") {
        window.navigate(normalized).map_err(|e| e.to_string())?;
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
        remember_cloud(&app, &raw_url);
        hide_launcher(&app);
        return Ok(());
    }

    let mut builder = mac_window(WebviewWindowBuilder::new(&app, "cloud", WebviewUrl::External(normalized)))
        .title("Life Ledger")
        .user_agent(SAFARI_UA)
        .min_inner_size(980.0, 700.0)
        .on_navigation(|url| {
            let current = CURRENT_CLOUD.lock().unwrap().clone();
            cloud_navigation_allowed(url, &current, &GRANTED_CLOUD.lock().unwrap())
        });

    builder = match load_window_state(&app, "cloud") {
        Some((x, y, width, height)) => builder.position(x, y).inner_size(width.max(980.0), height.max(700.0)),
        None => builder.inner_size(1280.0, 860.0),
    };

    let window = builder.build().map_err(|e| e.to_string())?;
    show_soon(&window);
    watch_window_lifecycle(&app, &window, false);
    remember_cloud(&app, &raw_url);
    refresh_menu(&app);
    let handle = app.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::Destroyed = event {
            let handle = handle.clone();
            // the window is unregistered after this event; rebuild once it is gone
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(200));
                let h = handle.clone();
                let _ = handle.run_on_main_thread(move || refresh_menu(&h));
            });
        }
    });
    hide_launcher(&app);
    Ok(())
}

#[derive(serde::Deserialize)]
struct SaveBackupRequest {
    filename: String,
    contents: String,
}

#[derive(serde::Serialize)]
struct SaveBackupResponse {
    cancelled: bool,
    path: Option<String>,
}

fn validate_json_export_length(length: usize) -> Result<(), String> {
    if length as u64 > MAX_JSON_IMPORT_BYTES {
        return Err("file-too-large".to_string());
    }
    Ok(())
}

// Keep an existing backup intact until the replacement is fully written on the same filesystem.
fn write_backup_atomic(path: &std::path::Path, bytes: &[u8]) -> Result<(), String> {
    use std::io::Write;
    let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| e.to_string())?.as_nanos();
    let temporary = path.with_file_name(format!(".life-ledger-backup-{}-{}.tmp", std::process::id(), nonce));
    let mut file = fs::OpenOptions::new().write(true).create_new(true).open(&temporary)
        .map_err(|e| e.to_string())?;
    let result = (|| {
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&temporary, path)
    })();
    if result.is_err() { let _ = fs::remove_file(&temporary); }
    result.map_err(|e: std::io::Error| e.to_string())
}

#[tauri::command]
fn save_backup_json(payload: SaveBackupRequest) -> Result<SaveBackupResponse, String> {
    validate_json_export_length(payload.contents.len())?;
    let maybe_path = rfd::FileDialog::new()
        .set_file_name(&payload.filename)
        .add_filter("JSON", &["json"])
        .save_file();

    match maybe_path {
        None => Ok(SaveBackupResponse {
            cancelled: true,
            path: None,
        }),
        Some(path) => {
            write_backup_atomic(&path, payload.contents.as_bytes())?;
            Ok(SaveBackupResponse {
                cancelled: false,
                path: Some(path.to_string_lossy().to_string()),
            })
        }
    }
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

fn validate_binary_export_length(length: usize) -> Result<(), String> {
    if length == 0 {
        return Err("invalid-body".to_string());
    }
    if length as u64 > MAX_BINARY_IMPORT_BYTES {
        return Err("file-too-large".to_string());
    }
    Ok(())
}

fn validate_binary_export_body(bytes: &[u8]) -> Result<(), String> {
    validate_binary_export_length(bytes.len())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum BackupImportKind {
    Json,
    Llmedia,
}

fn backup_import_kind(extension: Option<&str>) -> Result<BackupImportKind, String> {
    match extension.map(|value| value.to_ascii_lowercase()) {
        Some(ext) if ext == "json" => Ok(BackupImportKind::Json),
        Some(ext) if ext == "llmedia" => Ok(BackupImportKind::Llmedia),
        _ => Err(UNSUPPORTED_FILE_TYPE_ERROR.to_string()),
    }
}

fn import_limit_for_kind(kind: BackupImportKind) -> u64 {
    match kind {
        BackupImportKind::Json => MAX_JSON_IMPORT_BYTES,
        BackupImportKind::Llmedia => MAX_BINARY_IMPORT_BYTES,
    }
}

fn encode_open_file_payload(name: &str, data: &[u8]) -> Result<Vec<u8>, String> {
    let name_bytes = name.as_bytes();
    if name_bytes.is_empty() || name_bytes.len() > u16::MAX as usize {
        return Err("invalid-filename".to_string());
    }
    let mut framed = Vec::with_capacity(3 + name_bytes.len() + data.len());
    framed.push(OPEN_FILE_FRAME_VERSION);
    framed.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
    framed.extend_from_slice(name_bytes);
    framed.extend_from_slice(data);
    Ok(framed)
}

#[tauri::command]
fn save_backup_binary(request: Request<'_>) -> Result<SaveBackupResponse, String> {
    let bytes = match request.body() {
        InvokeBody::Raw(bytes) => bytes.clone(),
        InvokeBody::Json(_) => return Err("invalid-body".to_string()),
    };
    validate_binary_export_body(&bytes)?;
    let filename = request
        .headers()
        .get(BACKUP_FILENAME_HEADER)
        .and_then(|value| value.to_str().ok())
        .map(sanitize_llmedia_filename)
        .unwrap_or_else(|| DEFAULT_LLMEDIA_FILENAME.to_string());
    let maybe_path = rfd::FileDialog::new()
        .set_file_name(&filename)
        .add_filter("Life Ledger media backup", &["llmedia"])
        .save_file();
    match maybe_path {
        None => Ok(SaveBackupResponse {
            cancelled: true,
            path: None,
        }),
        Some(path) => {
            write_backup_atomic(&path, &bytes)?;
            Ok(SaveBackupResponse {
                cancelled: false,
                path: Some(path.to_string_lossy().to_string()),
            })
        }
    }
}

#[derive(serde::Serialize)]
struct OpenBackupResponse {
    cancelled: bool,
    name: Option<String>,
    contents: Option<String>,
}

/// Native confirmation sheet on the calling window (WKWebView shows no UI for window.confirm).
#[tauri::command]
fn ask_confirm(window: WebviewWindow, message: String, ok: Option<String>, cancel: Option<String>) -> bool {
    if from_stale_cloud_page(&window) {
        return false;
    }
    let ok = ok.unwrap_or_else(|| "OK".into());
    let cancel = cancel.unwrap_or_else(|| "Cancel".into());
    let result = rfd::MessageDialog::new()
        .set_parent(&window)
        .set_level(rfd::MessageLevel::Warning)
        .set_title("Life Ledger")
        .set_description(&message)
        .set_buttons(rfd::MessageButtons::OkCancelCustom(ok.clone(), cancel))
        .show();
    confirmed(&result, &ok)
}

fn confirmed(result: &rfd::MessageDialogResult, ok: &str) -> bool {
    match result {
        rfd::MessageDialogResult::Ok | rfd::MessageDialogResult::Yes => true,
        rfd::MessageDialogResult::Custom(label) => label == ok,
        _ => false,
    }
}

/// Native notice sheet (replaces window.alert).
#[tauri::command]
fn show_alert(window: WebviewWindow, message: String) {
    if from_stale_cloud_page(&window) {
        return;
    }
    let _ = rfd::MessageDialog::new()
        .set_parent(&window)
        .set_level(rfd::MessageLevel::Info)
        .set_title("Life Ledger")
        .set_description(&message)
        .set_buttons(rfd::MessageButtons::Ok)
        .show();
}

/// Dock click with no visible window: reopen the remembered workspace, else the launcher.
fn reopen_main_window(app: &AppHandle) {
    if let Some(window) = focused_main_window(app) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }
    match load_last_workspace(app) {
        Some(Workspace::Local) => {
            let _ = open_local_window(app.clone());
        }
        Some(Workspace::Cloud(url)) => {
            let _ = open_cloud_window(app.clone(), url);
        }
        None => show_launcher(app),
    }
}

#[tauri::command]
fn open_backup_json() -> Result<OpenBackupResponse, String> {
    let maybe_path = rfd::FileDialog::new().add_filter("JSON", &["json"]).pick_file();
    match maybe_path {
        None => Ok(OpenBackupResponse {
            cancelled: true,
            name: None,
            contents: None,
        }),
        Some(path) => {
            let metadata = fs::metadata(&path).map_err(|e| e.to_string())?;
            if metadata.len() > MAX_JSON_IMPORT_BYTES {
                return Err("file-too-large".to_string());
            }
            let contents = fs::read_to_string(&path).map_err(|e| e.to_string())?;
            let name = path.file_name().map(|v| v.to_string_lossy().to_string());
            Ok(OpenBackupResponse {
                cancelled: false,
                name,
                contents: Some(contents),
            })
        }
    }
}

#[tauri::command]
fn open_backup_file() -> Result<Response, String> {
    let maybe_path = rfd::FileDialog::new()
        .add_filter("Life Ledger backup", &["json", "llmedia"])
        .pick_file();
    let path = match maybe_path {
        None => return Err(BACKUP_CANCELLED_ERROR.to_string()),
        Some(path) => path,
    };
    let metadata = fs::metadata(&path).map_err(|e| e.to_string())?;
    let extension = path.extension().and_then(|value| value.to_str());
    let kind = backup_import_kind(extension)?;
    let limit = import_limit_for_kind(kind);
    if metadata.len() > limit {
        return Err("file-too-large".to_string());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    let name = path
        .file_name()
        .map(|value| value.to_string_lossy().to_string())
        .unwrap_or_else(|| "life-ledger-backup.json".to_string());
    let framed = encode_open_file_payload(&name, &bytes)?;
    Ok(Response::new(framed))
}

pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(all(feature = "qa", target_os = "macos"))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        open_local_window,
        open_cloud_window,
        forget_workspace,
            switch_workspace,
        save_backup_json,
        open_backup_json,
        save_backup_binary,
        open_backup_file,
        ask_confirm,
        show_alert,
        set_menu_language,
        open_setup_guide,
        check_for_updates,
        qa::qa_probe,
        qa::qa_report,
        qa::qa_sign_out
    ]);
    #[cfg(not(all(feature = "qa", target_os = "macos")))]
    let builder = builder.invoke_handler(tauri::generate_handler![
            open_local_window,
            open_cloud_window,
            forget_workspace,
            switch_workspace,
            save_backup_json,
            open_backup_json,
            save_backup_binary,
            open_backup_file,
            ask_confirm,
            show_alert,
            set_menu_language,
            open_setup_guide,
            check_for_updates
        ]);
    builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let menu = build_app_menu(app.handle(), "en")?;
            app.set_menu(menu)?;
            app.on_menu_event(|app, event| {
                if event.id().as_ref() == "check_updates" {
                    check_for_updates(app.clone());
                    return;
                }
                if let Some(url) = help_url(event.id().as_ref(), &current_menu_language()) {
                    let _ = std::process::Command::new("/usr/bin/open").arg(url).spawn();
                    return;
                }
                if let Some(action) = menu_action_for_id(event.id().as_ref()) {
                    emit_menu_action(app, action);
                }
            });

            if app.get_webview_window("launcher").is_none() {
                create_launcher(app.handle())?;
            }

            if let Some(workspace) = load_last_workspace(app.handle()) {
                match workspace {
                    Workspace::Local => {
                        let _ = open_local_window(app.handle().clone());
                    }
                    Workspace::Cloud(url) => {
                        let _ = open_cloud_window(app.handle().clone(), url);
                    }
                }
            }
            updates::schedule(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { has_visible_windows: false, .. } = event {
                reopen_main_window(app);
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (app, event);
        });
}

#[cfg(test)]
mod tests {
    use super::{
        classify_workspace, commit_if_current, encode_open_file_payload, backup_import_kind,
        import_limit_for_kind, menu_action_for_id, parse_window_state, physical_to_logical,
        sanitize_llmedia_filename, take_pending_geometry, validate_binary_export_body,
        validate_binary_export_length, validate_cloud_url, validate_json_export_length,
        with_desktop_cloud_flag, BackupImportKind, PendingWindowState, PhysicalPosition, PhysicalSize,
        Workspace, BACKUP_CANCELLED_ERROR, DEFAULT_LLMEDIA_FILENAME, MAX_BINARY_IMPORT_BYTES,
        MAX_JSON_IMPORT_BYTES, OPEN_FILE_FRAME_VERSION, UNSUPPORTED_FILE_TYPE_ERROR,
    };
    use std::sync::Mutex;
    use url::Url;

    #[test]
    fn every_menu_accelerator_maps_to_command_on_macos() {
        // muda: "Cmd" is META (not ⌘ on macOS); only "CmdOrCtrl" becomes ⌘. Guard every accelerator.
        let src = include_str!("lib.rs");
        let accels: Vec<&str> = src.match_indices("accelerator(a)").map(|_| "").collect();
        assert!(!accels.is_empty());
        for line in src.lines().filter(|l| l.contains("Some(\"") && l.contains("+") && l.contains(".item(&item(")) {
            assert!(line.contains("CmdOrCtrl+"), "accelerator without CmdOrCtrl: {line}");
            assert!(!line.contains("\"Cmd+") && !line.contains("+Cmd+"), "bare Cmd is not ⌘ on macOS: {line}");
        }
    }

    #[test]
    fn mac_shell_script_embeds_css_and_js() {
        let script = super::mac_shell_script();
        assert!(script.contains("ll-mac-shell") && script.contains("__llMac") && script.contains(".sidebar"));
        assert!(!script.contains("\\u{"), "Rust-only escape in injected JS");
        assert!(super::TRAFFIC_LIGHTS.0 >= 30.0, "lights must sit inside the sidebar card");
    }

    #[test]
    fn cloud_capability_covers_only_the_deployment_origin() {
        use super::cloud_capability_pattern;
        let u = url::Url::parse("https://life.example.com/app?desktop=tauri-cloud").unwrap();
        assert_eq!(cloud_capability_pattern(&u).as_deref(), Some("https://life.example.com/*"));
        let p = url::Url::parse("http://127.0.0.1:8787/").unwrap();
        assert_eq!(cloud_capability_pattern(&p).as_deref(), Some("http://127.0.0.1:8787/*"));
    }

    #[test]
    fn cloud_window_never_returns_to_an_earlier_deployment() {
        use super::cloud_navigation_allowed;
        let granted = vec!["https://a.example.com/*".to_string(), "https://b.example.com/*".to_string()];
        let current = "https://b.example.com/*";
        let ok = |u: &str| cloud_navigation_allowed(&url::Url::parse(u).unwrap(), current, &granted);
        assert!(ok("https://b.example.com/today?desktop=tauri-cloud"));
        assert!(ok("https://b.example.com/cdn-cgi/access/logout"));
        assert!(ok("https://team.cloudflareaccess.com/cdn-cgi/access/login/b.example.com"));
        assert!(ok("about:blank"));
        assert!(!ok("https://a.example.com/"), "the previous deployment keeps its capability, so it may not load");
        assert!(!ok("https://a.example.com:443/x"));
        assert!(ok("https://a.example.com:8443/"), "another port is another origin without a capability");
    }

    #[test]
    fn shell_commands_refuse_an_earlier_deployment_still_on_screen() {
        use super::stale_cloud_page;
        let current = "https://b.example.com/*";
        let page = |u: &str| url::Url::parse(u).unwrap();
        assert!(!stale_cloud_page("cloud", Some(&page("https://b.example.com/today")), current));
        assert!(stale_cloud_page("cloud", Some(&page("https://a.example.com/today")), current));
        assert!(stale_cloud_page("cloud", None, current), "unknown page: refuse");
        assert!(stale_cloud_page("cloud", Some(&page("https://b.example.com/")), ""), "no deployment opened yet");
        assert!(!stale_cloud_page("local", Some(&page("tauri://localhost/index.html")), current));
        assert!(!stale_cloud_page("launcher", None, current));
    }

    #[test]
    fn menu_labels_cover_every_language() {
        use super::menu_label;
        for key in ["switch_failed", "settings", "file", "new_habit", "view_longrange", "sidebar_toggle", "window", "zoom"] {
            for lang in ["zh", "en", "de"] {
                assert!(!menu_label(lang, key).is_empty(), "{key} {lang}");
            }
        }
        assert_eq!(menu_label("fr", "file"), "File");
        assert_eq!(menu_label("zh", "view_habits"), "习惯设置");
    }

    #[test]
    fn confirm_maps_only_the_ok_button_to_true() {
        use super::confirmed;
        assert!(confirmed(&rfd::MessageDialogResult::Custom("删除".into()), "删除"));
        assert!(!confirmed(&rfd::MessageDialogResult::Custom("取消".into()), "删除"));
        assert!(!confirmed(&rfd::MessageDialogResult::Cancel, "删除"));
        assert!(confirmed(&rfd::MessageDialogResult::Ok, "OK"));
    }

    #[test]
    fn allows_https() {
        assert!(validate_cloud_url("https://example.com/app").is_ok());
    }

    #[test]
    fn allows_local_http() {
        assert!(validate_cloud_url("http://localhost:8787").is_ok());
        assert!(validate_cloud_url("http://127.0.0.1:3000").is_ok());
    }

    #[test]
    fn rejects_non_https() {
        assert!(validate_cloud_url("http://example.com").is_err());
        assert!(validate_cloud_url("file:///tmp/a").is_err());
        assert!(validate_cloud_url("javascript:alert(1)").is_err());
    }

    #[test]
    fn rejects_credentials() {
        assert!(validate_cloud_url("https://user:pass@example.com").is_err());
    }

    #[test]
    fn desktop_cloud_flag_preserves_existing_query_and_hash() {
        let url = Url::parse("https://example.com/app?tenant=acme#section-2").unwrap();
        let flagged = with_desktop_cloud_flag(url);
        assert_eq!(
            flagged.as_str(),
            "https://example.com/app?tenant=acme&desktop=tauri-cloud#section-2"
        );
    }

    #[test]
    fn desktop_cloud_flag_handles_url_without_query_or_hash() {
        let url = Url::parse("https://example.com/app").unwrap();
        let flagged = with_desktop_cloud_flag(url);
        assert_eq!(flagged.as_str(), "https://example.com/app?desktop=tauri-cloud");
    }

    #[test]
    fn desktop_cloud_flag_replaces_an_existing_marker() {
        let url = Url::parse("https://example.com/app?desktop=browser&tenant=acme").unwrap();
        let flagged = with_desktop_cloud_flag(url);
        assert_eq!(flagged.query_pairs().filter(|(key, _)| key == "desktop").count(), 1);
        assert_eq!(flagged.query_pairs().find(|(key, _)| key == "desktop").unwrap().1, "tauri-cloud");
        assert_eq!(flagged.query_pairs().find(|(key, _)| key == "tenant").unwrap().1, "acme");
    }

    #[test]
    fn window_state_round_trips_valid_values() {
        assert_eq!(parse_window_state("10:20:1280:860"), Some((10.0, 20.0, 1280.0, 860.0)));
        assert_eq!(parse_window_state("-40:-5:900.5:760"), Some((-40.0, -5.0, 900.5, 760.0)));
    }

    #[test]
    fn window_state_rejects_malformed_or_nonsensical_values() {
        assert_eq!(parse_window_state(""), None);
        assert_eq!(parse_window_state("10:20:1280"), None);
        assert_eq!(parse_window_state("10:20:1280:860:extra"), None);
        assert_eq!(parse_window_state("nope:20:1280:860"), None);
        assert_eq!(parse_window_state("10:20:0:860"), None);
        assert_eq!(parse_window_state("10:20:1280:-1"), None);
    }

    #[test]
    fn physical_to_logical_divides_by_the_scale_factor() {
        let position = PhysicalPosition::new(150, 300);
        let size = PhysicalSize::new(1920u32, 1080u32);
        assert_eq!(physical_to_logical(position, size, 1.0), (150.0, 300.0, 1920.0, 1080.0));
        assert_eq!(physical_to_logical(position, size, 1.5), (100.0, 200.0, 1280.0, 720.0));
        assert_eq!(physical_to_logical(position, size, 2.0), (75.0, 150.0, 960.0, 540.0));
    }

    #[test]
    fn window_state_round_trip_survives_a_physical_to_logical_conversion() {
        let position = PhysicalPosition::new(240, 90);
        let size = PhysicalSize::new(2560u32, 1720u32);
        let logical = physical_to_logical(position, size, 2.0);
        let contents = format!("{}:{}:{}:{}", logical.0, logical.1, logical.2, logical.3);
        assert_eq!(parse_window_state(&contents), Some(logical));
    }

    #[test]
    fn commit_if_current_returns_geometry_only_for_the_latest_generation() {
        let pending = Mutex::new(PendingWindowState {
            generation: 3,
            geometry: Some((1.0, 2.0, 3.0, 4.0)),
        });
        // A stale (superseded) debounced writer must not write, and must not consume the geometry.
        assert_eq!(commit_if_current(&pending, 2), None);
        assert_eq!(pending.lock().unwrap().geometry, Some((1.0, 2.0, 3.0, 4.0)));
        // The current generation's writer takes it exactly once.
        assert_eq!(commit_if_current(&pending, 3), Some((1.0, 2.0, 3.0, 4.0)));
        assert_eq!(pending.lock().unwrap().geometry, None);
        assert_eq!(commit_if_current(&pending, 3), None);
    }

    #[test]
    fn menu_action_for_id_maps_known_menu_items() {
        assert_eq!(menu_action_for_id("view_today"), Some("view:today"));
        assert_eq!(menu_action_for_id("sidebar_toggle"), Some("sidebar:toggle"));
        assert_eq!(menu_action_for_id("view_longrange"), Some("view:longrange"));
        assert_eq!(menu_action_for_id("view_ledger"), Some("view:ledger"));
        assert_eq!(menu_action_for_id("export_backup"), Some("export"));
        assert_eq!(menu_action_for_id("unknown_item"), None);
    }

    #[test]
    fn help_menu_links_follow_language() {
        assert!(super::help_url("help_guide", "zh").unwrap().ends_with("README.zh-CN.md"));
        assert!(super::help_url("help_guide", "en").unwrap().ends_with("#readme"));
        assert!(super::help_url("help_whats_new", "de").unwrap().ends_with("/releases"));
        assert_eq!(super::help_url("view_today", "en"), None);
    }

    #[test]
    fn menu_action_for_id_maps_date_navigation() {
        assert_eq!(menu_action_for_id("date_today"), Some("date:today"));
        assert_eq!(menu_action_for_id("date_prev"), Some("date:prev"));
        assert_eq!(menu_action_for_id("date_next"), Some("date:next"));
    }

    #[test]
    fn classify_workspace_validates_local_and_cloud_urls() {
        assert_eq!(classify_workspace("local"), Some(Workspace::Local));
        assert_eq!(
            classify_workspace("https://example.com/app"),
            Some(Workspace::Cloud("https://example.com/app".into()))
        );
        assert_eq!(classify_workspace("http://example.com"), None);
        assert_eq!(classify_workspace(""), None);
        assert_eq!(classify_workspace("   "), None);
    }

    #[test]
    fn logout_url_targets_the_given_deployment_origin() {
        let url = super::logout_url("https://b.example.com:8443/app?tenant=acme#x").unwrap();
        assert_eq!(url.as_str(), "https://b.example.com:8443/cdn-cgi/access/logout");
        assert_eq!(super::logout_url(""), None);
    }

    #[test]
    fn forgetting_reports_failures_and_keeps_a_local_workspace() {
        let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("ll-forget-test-{}-{}", std::process::id(), nonce));
        std::fs::create_dir(&dir).unwrap();
        let file = dir.join("last-workspace.txt");
        assert_eq!(super::remove_remembered(&file), Ok(()), "already gone");
        assert_eq!(super::forget_cloud(&file), Ok(()));
        std::fs::write(&file, "local").unwrap();
        assert_eq!(super::forget_cloud(&file), Ok(()));
        assert!(file.exists(), "a remembered local workspace stays");
        std::fs::write(&file, "https://example.com/app").unwrap();
        assert_eq!(super::forget_cloud(&file), Ok(()));
        assert!(!file.exists());
        // a directory can be neither read nor removed as a file
        assert!(super::remove_remembered(&dir).is_err());
        assert!(super::forget_cloud(&dir).is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn take_pending_geometry_flushes_and_invalidates_any_in_flight_debounced_write() {
        let pending = Mutex::new(PendingWindowState {
            generation: 5,
            geometry: Some((10.0, 20.0, 980.0, 700.0)),
        });
        let queued_generation = pending.lock().unwrap().generation;
        // A window-close flush takes whatever is pending immediately.
        assert_eq!(take_pending_geometry(&pending), Some((10.0, 20.0, 980.0, 700.0)));
        // The debounced writer that was already in flight for `queued_generation` is superseded
        // and must write nothing when it eventually wakes up.
        assert_eq!(commit_if_current(&pending, queued_generation), None);
        // A duplicate close flush finds nothing left to write.
        assert_eq!(take_pending_geometry(&pending), None);
    }

    #[test]
    fn sanitize_llmedia_filename_accepts_safe_names_and_rejects_paths() {
        assert_eq!(
            sanitize_llmedia_filename("life-ledger-media-2026-10.llmedia"),
            "life-ledger-media-2026-10.llmedia"
        );
        assert_eq!(
            sanitize_llmedia_filename("life-ledger-media-2026-10.LLMEDIA"),
            "life-ledger-media-2026-10.llmedia"
        );
        assert_eq!(
            sanitize_llmedia_filename("/tmp/evil/secret.llmedia"),
            DEFAULT_LLMEDIA_FILENAME
        );
        assert_eq!(
            sanitize_llmedia_filename("subdir\\secret.llmedia"),
            DEFAULT_LLMEDIA_FILENAME
        );
        assert_eq!(sanitize_llmedia_filename("notes.json"), DEFAULT_LLMEDIA_FILENAME);
    }

    #[test]
    fn open_file_frame_round_trips_name_and_bytes() {
        let payload = b"{\"ok\":true}";
        let name = "backup.json";
        let framed = encode_open_file_payload(name, payload).unwrap();
        assert_eq!(framed[0], OPEN_FILE_FRAME_VERSION);
        let name_len = u16::from_le_bytes([framed[1], framed[2]]) as usize;
        let name_end = 3 + name_len;
        assert_eq!(&framed[3..name_end], name.as_bytes());
        assert_eq!(&framed[name_end..], payload);
    }

    #[test]
    fn import_limits_follow_backup_kind() {
        assert_eq!(import_limit_for_kind(BackupImportKind::Json), MAX_JSON_IMPORT_BYTES);
        assert_eq!(import_limit_for_kind(BackupImportKind::Llmedia), MAX_BINARY_IMPORT_BYTES);
    }

    #[test]
    fn binary_export_rejects_empty_and_oversized_bodies_before_dialog() {
        assert_eq!(validate_binary_export_body(b""), Err("invalid-body".to_string()));
        assert_eq!(
            validate_binary_export_length(MAX_BINARY_IMPORT_BYTES as usize + 1),
            Err("file-too-large".to_string())
        );
        assert!(validate_binary_export_body(&[1]).is_ok());
    }

    #[test]
    fn json_export_uses_the_same_limit_as_json_import() {
        assert!(validate_json_export_length(MAX_JSON_IMPORT_BYTES as usize).is_ok());
        assert_eq!(
            validate_json_export_length(MAX_JSON_IMPORT_BYTES as usize + 1),
            Err("file-too-large".to_string())
        );
    }

    #[test]
    fn backup_import_kind_accepts_json_and_llmedia_only() {
        assert_eq!(backup_import_kind(Some("json")), Ok(BackupImportKind::Json));
        assert_eq!(backup_import_kind(Some("JSON")), Ok(BackupImportKind::Json));
        assert_eq!(backup_import_kind(Some("llmedia")), Ok(BackupImportKind::Llmedia));
        assert_eq!(backup_import_kind(Some("LLMedia")), Ok(BackupImportKind::Llmedia));
        assert_eq!(backup_import_kind(None), Err(UNSUPPORTED_FILE_TYPE_ERROR.to_string()));
        assert_eq!(backup_import_kind(Some("txt")), Err(UNSUPPORTED_FILE_TYPE_ERROR.to_string()));
    }

    #[test]
    fn backup_cancelled_error_is_stable() {
        assert_eq!(BACKUP_CANCELLED_ERROR, "backup-cancelled");
    }

    #[test]
    fn backup_atomic_replacement_keeps_original_when_rename_fails() {
        let nonce = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("ll-backup-test-{}-{}", std::process::id(), nonce));
        std::fs::create_dir(&dir).unwrap();
        let file = dir.join("backup.json");
        std::fs::write(&file, b"old").unwrap();
        super::write_backup_atomic(&file, b"new").unwrap();
        assert_eq!(std::fs::read(&file).unwrap(), b"new");
        let blocked = dir.join("blocked.json");
        std::fs::create_dir(&blocked).unwrap();
        std::fs::write(blocked.join("original"), b"keep").unwrap();
        assert!(super::write_backup_atomic(&blocked, b"replacement").is_err());
        assert_eq!(std::fs::read(blocked.join("original")).unwrap(), b"keep");
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 2, "temporary file is cleaned up");
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
}

#[cfg(mobile)]
mod mobile;

#[cfg(desktop)]
pub use desktop::run;

#[cfg(mobile)]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    mobile::run();
}
