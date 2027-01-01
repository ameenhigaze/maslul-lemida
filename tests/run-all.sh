#!/usr/bin/env bash
# מריץ את כל הבדיקות מקצה לקצה מול אמולטור מקומי של Firebase.
# צריך: node, python3, playwright (עם chromium), ו-firebase-tools (npm i -g firebase-tools).
# שימוש: tests/run-all.sh            או בדיקה אחת: tests/run-all.sh multi-teacher
set -u
cd "$(dirname "$0")/.."
ROOT=$(pwd); PORT=${PORT:-5173}; FS=127.0.0.1:8080; AU=127.0.0.1:9099
started=()
if ! curl -s -m 2 "http://$FS" >/dev/null; then
  echo "מפעיל אמולטור Firebase…"
  (firebase emulators:start --only auth,firestore --project demo-maslul > tests/out-emulator.log 2>&1 &) ; started+=(emu)
  for i in $(seq 1 40); do curl -s -m 2 "http://$FS" >/dev/null && break; sleep 1; done; sleep 4
fi
if ! curl -s -m 2 "http://127.0.0.1:$PORT/index.html" >/dev/null; then
  (python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &) ; started+=(web); sleep 1
fi
export APP_URL="http://127.0.0.1:$PORT/"
[ -n "${NODE_PATH:-}" ] || export NODE_PATH=$(npm root -g)
tests=("$@"); [ ${#tests[@]} -gt 0 ] || tests=($(ls tests/e2e/*.js | xargs -n1 basename | sed 's/\.js$//'))
pass=0; fail=0; failed=()
if [ $# -eq 0 ]; then
  echo "=== rules (ניסיונות פריצה לחוקי האבטחה)"
  if node tests/rules/rules.test.js > tests/out-rules.log 2>&1; then pass=$((pass+1)); else fail=$((fail+1)); failed+=(rules); fi
  grep -E "^(FAIL|ALL|ABORT)" tests/out-rules.log
  echo "=== csharp (מנוע ההרצה של C#: כל הקוד מהקורסים ובדיקות שפה)"
  if node tests/csharp/features.mjs > tests/out-csharp.log 2>&1 && node tests/csharp/corpus.mjs >> tests/out-csharp.log 2>&1; then pass=$((pass+1)); else fail=$((fail+1)); failed+=(csharp); fi
  grep -E "^(FAIL|features|courses|PAGE|PRACTICE)" tests/out-csharp.log
  echo "=== push-worker (שרת ההתראות: אימות חתימה, הרשאות, חשבון שירות)"
  if node tests/push-worker/worker.test.mjs > tests/out-push-worker.log 2>&1; then pass=$((pass+1)); else fail=$((fail+1)); failed+=(push-worker); fi
  grep -E "^(FAIL|push worker)" tests/out-push-worker.log
fi
for t in "${tests[@]}"; do
  curl -s -m 10 -X DELETE "http://$FS/emulator/v1/projects/demo-maslul/databases/(default)/documents" >/dev/null
  curl -s -m 10 -X DELETE "http://$AU/emulator/v1/projects/demo-maslul/accounts" >/dev/null
  echo "=== $t"
  if timeout 240 node "tests/e2e/$t.js" 2>&1 | tee "tests/out-$t.log" | grep -E "^(OK|FAIL|ABORT|ERRORS)"; then :; fi
  if grep -qE "^(FAIL|ABORT)" "tests/out-$t.log" || ! grep -qE "^ERRORS" "tests/out-$t.log"; then fail=$((fail+1)); failed+=("$t"); else pass=$((pass+1)); fi
done
echo; echo "עברו: $pass · נכשלו: $fail ${failed[*]:-}"
[ $fail -eq 0 ]
