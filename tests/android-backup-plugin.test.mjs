import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BACKUP_PLUGIN_CLASS, PROGUARD_RULE } from "../scripts/android-prepare.mjs";

const plugin = readFileSync(new URL("../src-tauri/android/src/main/java/BackupPlugin.kt", import.meta.url), "utf8");
const mobileRs = readFileSync(new URL("../src-tauri/src/mobile/backup.rs", import.meta.url), "utf8");
const mobileModRs = readFileSync(new URL("../src-tauri/src/mobile/mod.rs", import.meta.url), "utf8");
const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/android-local.json", import.meta.url), "utf8"));

test("android backup plugin uses SAF create/open document intents", () => {
  assert.match(plugin, /Intent\.ACTION_CREATE_DOCUMENT/);
  assert.match(plugin, /import androidx\.activity\.result\.ActivityResult/);
  assert.doesNotMatch(plugin, /android\.app\.ActivityResult/);
  assert.match(plugin, /Intent\.ACTION_OPEN_DOCUMENT/);
  assert.match(plugin, /"application\/json"/);
  assert.match(plugin, /"text\/plain"/);
  assert.doesNotMatch(plugin, /READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/);
  assert.match(plugin, /openFileDescriptor/);
  assert.match(plugin, /BufferedOutputStream/);
  assert.match(plugin, /BufferedInputStream/);
  assert.match(plugin, /ioExecutor\.execute\s*\{\s*try\s*\{\s*val displayName = queryDisplayName/s);
  assert.match(plugin, /flushError/);
});

test("mobile backup commands and capabilities stay android-scoped", () => {
  assert.match(mobileRs, /register_android_plugin\(PLUGIN_CLASS, "BackupPlugin"\)/);
  // Rust, Kotlin and the ProGuard rule must name the same class, or the plugin is missing at run time.
  assert.match(mobileRs, /const PLUGIN_CLASS: &str = "app\.zubinli\.lifeledger\.backup";/);
  assert.match(plugin, /^package app\.zubinli\.lifeledger\.backup\r?$/m);
  assert.equal(BACKUP_PLUGIN_CLASS, "app.zubinli.lifeledger.backup.BackupPlugin");
  assert.ok(PROGUARD_RULE.includes(`-keep class ${BACKUP_PLUGIN_CLASS} {`));
  assert.match(mobileRs, /pub struct BackupHandle\(pub\(crate\) Mutex<Option<PluginHandle<Wry>>>\);/);
  assert.match(mobileRs, /pub fn plugin\(\) -> tauri::plugin::TauriPlugin<Wry>/);
  assert.doesNotMatch(mobileRs, /pub async fn android_\w+<R: Runtime>/);
  assert.equal([...mobileRs.matchAll(/#\[tauri::command\]\s+pub async fn android_/g)].length, 9);
  assert.match(mobileRs, /#\[derive\(Debug, Deserialize, Serialize\)\]\s+pub struct CloseIoResponse/);
  assert.match(mobileRs, /#\[derive\(Debug, Deserialize, Serialize\)\]\s+pub struct ReadChunkResponse/);
  // An eval() in setup lands in the document before the page and is lost, taking native backup and Back with it.
  assert.match(mobileRs, /\.js_init_script\(ANDROID_INIT_SCRIPT\)/);
  assert.doesNotMatch(mobileModRs, /\.eval\(/);
  assert.ok(capability.permissions.includes("allow-android-pick-import"));
  assert.ok(capability.permissions.includes("allow-android-backup-open-write"));
  assert.doesNotMatch(readFileSync(new URL("../src-tauri/capabilities/local-only.json", import.meta.url), "utf8"), /allow-android/);
});

test("android backup plugin opens only URIs the system picker returned", () => {
  const body = name => plugin.slice(plugin.indexOf(`fun ${name}(`)).split("@Command")[0];
  assert.match(body("importPickResult"), /readableUris\.add\(uri\.toString\(\)\)/);
  assert.match(body("exportPickResult"), /writableUris\.add\(uri\.toString\(\)\)/);
  for (const [name, set] of [["documentLength", "readableUris"], ["openRead", "readableUris"], ["openWrite", "writableUris"]]) {
    assert.match(body(name), new RegExp(`if \\(args\\.uri !in ${set}\\) \\{\\s*invoke\\.reject[^}]*return@execute[^}]*\\}\\s*(val uri = )?`));
    assert.ok(body(name).indexOf(`!in ${set}`) < body(name).indexOf("Uri.parse"), `${name} must check before using the URI`);
  }
});
