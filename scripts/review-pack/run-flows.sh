#!/usr/bin/env bash
# Called from android-emulator-runner, which runs `script:` via `sh -c` (dash): bash-only syntax must live here.
set -euo pipefail
adb wait-for-device
# The emulator can report boot_completed before system services are up, and system_server may restart
# under load ("cmd: Can't find service: package"). Wait until the package manager answers.
wait_pm() { for _ in $(seq 1 90); do adb shell pm path android >/dev/null 2>&1 && return 0; sleep 2; done; echo "package manager never came up" >&2; return 1; }
wait_pm
adb shell settings put global auto_time 1
adb shell settings put global auto_time_zone 1
adb shell service call alarm 3 s16 Europe/Berlin || adb shell setprop persist.sys.timezone Europe/Berlin
adb install -r "$SIGNED_APK"
wait_pm

PACK=android-review-pack
mkdir -p "$PACK/metrics-raw" "$PACK/recordings" "$PACK/screenshots" "$PACK/junit-parts"
cd "$GITHUB_WORKSPACE"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=120000

FLOWS=(
  01-cold-start
  02-tabs-tour
  03-welcome-empty
  04-navigation-back
  05-fab-expense
  06-habits-mood
  07-focus-settings
  08-process-death
)

JUNIT_PARTS=()
FAIL=0
# The first screenrecord right after boot often fails on CI emulators ("Failed to capture screen
# recording"), which failed flow 01 before the App was even looked at. Warm the encoder up once.
adb shell screenrecord --time-limit 2 /sdcard/warmup.mp4 >/dev/null 2>&1 || true
adb shell rm -f /sdcard/warmup.mp4 >/dev/null 2>&1 || true
export REVIEW_PACK_SOFTWARE_GPU=1  # emulator runs -gpu swiftshader_indirect (see workflow)

for flow in "${FLOWS[@]}"; do
  adb shell am force-stop "$ANDROID_PKG" || true
  adb shell dumpsys gfxinfo "$ANDROID_PKG" reset >/dev/null 2>&1 || true
  COLD_MS=""
  if [ "$flow" = "01-cold-start" ]; then
    wait_pm
    adb shell pm clear "$ANDROID_PKG" || { sleep 5; wait_pm; adb shell pm clear "$ANDROID_PKG"; }
    # Median of 5 fresh-data cold starts (Macrobenchmark practice): one sample on a busy emulator swung 2.4-6.0 s.
    SAMPLES=""
    for i in 1 2 3 4 5; do
      adb shell am force-stop "$ANDROID_PKG" || true
      adb shell pm clear "$ANDROID_PKG" >/dev/null 2>&1 || true
      sleep 2
      START_OUT="$(adb shell am start -W -n "$ANDROID_ACTIVITY" 2>&1 || true)"
      MS="$(echo "$START_OUT" | awk '/TotalTime:/ {print $2; exit}')"
      [ -n "$MS" ] && SAMPLES="$SAMPLES $MS"
      sleep 3
    done
    echo "cold start samples (ms):$SAMPLES" | tee "$PACK/cold-start-samples.txt"
    COLD_MS="$(printf '%s\n' $SAMPLES | sort -n | awk '{a[NR]=$1} END {if (NR) print a[int((NR+1)/2)]}')"
    adb shell am force-stop "$ANDROID_PKG" || true
  fi

  set +e
  maestro test \
    --format junit \
    --output "$PACK/junit-parts/${flow}.xml" \
    --test-output-dir "$PACK/maestro/${flow}" \
    --debug-output "$PACK/maestro/${flow}/debug" \
    -e TODAY_ZH="$TODAY_ZH" \
    -e TODAY_EN="$TODAY_EN" \
    -e TODAY_DE="$TODAY_DE" \
    ".maestro/${flow}.yaml"
  rc=$?
  set -e
  if [ "$rc" -ne 0 ]; then FAIL=1; fi
  JUNIT_PARTS+=("$PACK/junit-parts/${flow}.xml")

  GFX="$(adb shell dumpsys gfxinfo "$ANDROID_PKG" 2>/dev/null || true)"
  export GFX_SNAP="$GFX"
  export OUT_JSON="$PACK/metrics-raw/${flow}.json"
  export METRIC_EXTRA="{\"coldStartMs\":${COLD_MS:-null},\"video\":\"recordings/${flow}.mp4\"}"
  node --input-type=module -e "
    import { writeFile } from 'node:fs/promises';
    import { parseGfxInfo } from './scripts/review-pack/summarize.mjs';
    const gfx = process.env.GFX_SNAP || '';
    const extra = JSON.parse(process.env.METRIC_EXTRA || '{}');
    await writeFile(process.env.OUT_JSON, JSON.stringify({ ...parseGfxInfo(gfx), ...extra }, null, 2) + '\n');
  "

  # Maestro writes media relative to cwd or its output dir depending on version: collect from both.
  for d in recordings screenshots; do
    find . "$PACK/maestro/${flow}" -path "./$PACK" -prune -o -type f -path "*${d}/*" -print 2>/dev/null | while read -r f; do cp -f "$f" "$PACK/$d/"; done
  done
done

node --input-type=module -e "
  import { mergeJUnitReports, buildReviewPack } from './scripts/review-pack/summarize.mjs';
  const parts = process.argv.slice(1);  // node -e has no script path in argv: slice(2) dropped flow 01
  await mergeJUnitReports(parts, 'android-review-pack/junit.xml');
  await buildReviewPack({ packDir: 'android-review-pack' });
" "${JUNIT_PARTS[@]}"

if [ "$FAIL" -ne 0 ]; then
  echo "One or more Maestro flows failed (see junit.xml and index.html)"
  exit 1
fi

