#!/usr/bin/env bash
# One script for android-emulator-runner (it runs each `script:` line in a separate shell).
set -o pipefail
mkdir -p android-review-pack
bash scripts/review-pack/boot-emulator.sh
(adb logcat -v time > android-review-pack/logcat-live.txt 2>&1 &)
bash scripts/review-pack/run-flows.sh 2>&1 | tee android-review-pack/run-flows.log
