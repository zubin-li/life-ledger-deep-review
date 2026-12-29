# Build and check the Android app

How to build the offline Android test APK on Windows and check that it starts in an emulator. The CI equivalent is `.github/workflows/android-cloud-build.yml` (Linux); keep the two in step. Note that CI signs with a throwaway key generated per run, so its artifact is a test APK and cannot be published.

There are two variants with separate application ids, so both can be installed on one phone:

| Variant | Application id | Configuration |
| --- | --- | --- |
| Test (default: local builds and CI) | `app.zubinli.lifeledger.androidtest` | `src-tauri/tauri.android.conf.json` |
| Release | `app.zubinli.lifeledger` | the same file, overlaid with `src-tauri/tauri.android.release.conf.json` |

The steps below build the test variant; see "Release variant" for the other one. Both read `version` and `versionCode` from `tauri.android.conf.json`. `version` is the Android line, starting at 1.0.0 and independent of `package.json` and `tauri.conf.json` (the Mac line). `versionCode` is an explicit integer that only goes up: raise it by 1 for each release, and never go below 2002000, because a release-signed build with 2001002 has already been delivered.

Last run from a clean checkout on 2026-12-29 (Windows 11): about 10 minutes, 9 of them in the final build, with four Cargo jobs and warm Cargo and Gradle download caches.

## Toolchain

| Tool | Version | Location on the reference machine |
| --- | --- | --- |
| Node.js | 24.14.0 (CI uses 22) | on `PATH` |
| JDK | Temurin 17.0.15 | `D:/dev/jdk-17.0.15+6` |
| Android SDK | platforms 35 and 36, build-tools 35.0.0, platform-tools | `D:/dev/android-sdk` |
| Android NDK | 27.2.12479018 | `D:/dev/android-sdk/ndk/27.2.12479018` |
| Rust | 1.100.1 with the four Android targets | rustup default |
| Tauri CLI | 2.11.5 | `node_modules`, installed by `npm ci` |
| Gradle cache | Gradle 8.14.3, fetched by the wrapper | `D:/dev/gradle` |
| Emulator (check only) | 37.3.10, image `android-35;google_apis;x86_64` | SDK folder; virtual devices in `D:/dev/avd` |

Rust targets: `rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android`.

Environment variables (Git Bash form; the reference machine sets all but the last at user level):

```bash
export JAVA_HOME=D:/dev/jdk-17.0.15+6
export ANDROID_HOME=D:/dev/android-sdk ANDROID_SDK_ROOT=D:/dev/android-sdk
export NDK_HOME=D:/dev/android-sdk/ndk/27.2.12479018 ANDROID_NDK_HOME=D:/dev/android-sdk/ndk/27.2.12479018
export GRADLE_USER_HOME=D:/dev/gradle
export ANDROID_AVD_HOME=D:/dev/avd   # emulator check only
```

## Build

From the repository root, in this order:

```bash
npm ci
npm run build:ui
npm run android:prepare
npx tauri icon public/assets/app-icon.svg --output src-tauri/icons
git restore src-tauri/icons/icon.icns
npx tauri android init --ci
node scripts/android-manifest.mjs src-tauri/gen/android
node scripts/android-prepare.mjs src-tauri/gen/android
npm run tauri -- android build --debug --apk --target aarch64
```

Output: `src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk`, about 140 MB, signed with the debug key.

`android-prepare.mjs` does two jobs: without an argument it writes the offline web files to `android-dist/`; with the Android project folder it copies the backup plugin into that project. Both are needed. Later builds need only the last command, unless `src-tauri/gen/android` was regenerated: then run the two `node scripts/…` lines again. The same applies once to a project generated before the plugin moved to the package `app.zubinli.lifeledger.backup` (December 2026); without it the app cannot find the plugin.

On a machine with little free memory, set `CARGO_BUILD_JOBS=4`.

### Release variant

Pass the overlay to both Tauri commands. The generated project belongs to one application id, so delete it when you switch variants:

```bash
rm -rf src-tauri/gen/android
npx tauri android init --ci --config src-tauri/tauri.android.release.conf.json
node scripts/android-manifest.mjs src-tauri/gen/android
node scripts/android-prepare.mjs src-tauri/gen/android
npm run tauri -- android build --apk --target aarch64 --config src-tauri/tauri.android.release.conf.json
```

Without `--debug` the APK is minified and unsigned: `app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk`. For a check in the emulator, align it with `zipalign` and sign it with your debug key. Such an APK is not a release and cannot update one; only the owner's key can. `scripts/android-apk-check.mjs` expects the test id unless you pass `app.zubinli.lifeledger` as its fourth argument.

## Check it in an emulator

A successful build or `adb install` does not show that the app works. Start it and look at it.

Once:

```bash
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager.bat" --install emulator "system-images;android-35;google_apis;x86_64"
mkdir -p "$ANDROID_AVD_HOME"
echo no | "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager.bat" create avd -n lifeledger35 -k "system-images;android-35;google_apis;x86_64" -d pixel_6
"$ANDROID_HOME/emulator/emulator.exe" -accel-check   # must report WHPX as usable
```

Start the emulator without a window, in its own terminal:

```bash
"$ANDROID_HOME/emulator/emulator.exe" -avd lifeledger35 -no-window -no-audio -no-boot-anim -no-snapshot -memory 2048 -cores 4 -gpu swiftshader_indirect
```

Then:

```bash
export MSYS_NO_PATHCONV=1
adb="$ANDROID_HOME/platform-tools/adb.exe"; app=app.zubinli.lifeledger.androidtest
until [ "$("$adb" shell getprop sys.boot_completed | tr -d '\r')" = 1 ]; do sleep 2; done
"$adb" install -r src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
"$adb" shell am start -W -n $app/.MainActivity
sleep 15; "$adb" exec-out screencap -p > screen.png
"$adb" logcat -d --pid="$("$adb" shell pidof $app | tr -d '\r')" | grep -E " [WEF] "
"$adb" logcat -d -b crash
```

Accept the build when the Today page is visible (not blank, not the splash screen), the bottom navigation opens each page, and an entry added in Money is still there after `"$adb" shell am force-stop $app` and a new start.

Then check the parts that touch the system. "No error" is not a pass for any of them:

- **Backup and the file picker.** Add a few entries, export through Settings → Import & export, and pull the file with `adb pull`. Clear the app data (`"$adb" shell pm clear $app`, test data only), import the file and confirm the prompt. Export again and compare both files record by record: only the two `exportedAt` values may differ. A second restore is refused until the first one is undone.
- **Back** (`"$adb" shell input keyevent 4`). One press closes the open category chooser, dialog, sheet or day drawer; on any other page it returns to Today; on Today it leaves the app. The first press only hides the keyboard if it is showing.
- **Insets.** The page title starts below the status bar, and the bottom buttons stay clear of the gesture bar.
- **Update.** Install an APK with a lower `versionCode` and the same id and key, add an entry, then install the new one with `adb install -r`. The entry must still be there.

Known gaps (no issue tracks them yet), seen on 2026-12-29 in the Android 35 emulator (WebView 124): with two layers open, a second Back press without a touch in between leaves the app instead of closing the next layer (Chromium skips history entries added without a user gesture); and `env(safe-area-inset-bottom)` is 0, so the gesture bar touches the lower edge of the Add entry buttons.

For page errors, forward the debug WebView and open `chrome://inspect` in Chrome:

```bash
"$adb" forward tcp:9333 localabstract:webview_devtools_remote_"$("$adb" shell pidof $app | tr -d '\r')"
```

Shut the emulator down once the checks above are done, not before — `"$adb" emu kill`.

## Known traps

- **An older test app refuses the update** with `INSTALL_FAILED_VERSION_DOWNGRADE`. Before `versionCode` was explicit, test builds derived it from the Mac version (3003006). Install once with `adb install -r -d`, which keeps the data of a debug build, or uninstall the old app.
- **The arm64 APK runs on the x86_64 emulator.** The `google_apis` image for Android 35 translates arm64 code, so no x86_64 build is needed. This does not replace a test on a real phone, and speed in the emulator says nothing about speed on one.
- **The APK's `assets/` holds only `tauri.conf.json`.** Tauri compresses the web files into the native library. Searching the `.so` for page code finds nothing; that is not a missing front end.
- **`tauri icon` rewrites the tracked `icon.icns`.** Restore it, as above; the other icons it writes are ignored by Git.
- **Windows needs Developer Mode.** The build links the native library into `jniLibs` with a symbolic link, which Windows otherwise refuses.
- **`src-tauri/permissions/autogenerated/*.toml` belong in Git.** `src-tauri/build.rs` writes one per app command. If a build leaves a new one untracked, a command was added: commit the file with it.
- **`scripts/android-apk-check.mjs` cannot finish on Windows.** Node refuses to start `apkanalyzer.bat` directly (`EINVAL`), and the script reports only `apkanalyzer dex list failed`. Use its CI run, or check by hand with `aapt2 dump permissions <apk>` and `apkanalyzer.bat dex packages --defined-only <apk>` (it must list `BackupPlugin`).
- **One font error in the log is expected.** `public/styles.css` imports Google Fonts, and the app has no `INTERNET` permission, so the request fails with `net::ERR_CACHE_MISS` and system fonts are used.
- **Git Bash rewrites `/…` arguments.** Set `MSYS_NO_PATHCONV=1` before `adb` commands with device paths.
