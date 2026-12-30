#!/bin/bash
# Run by .eas/workflows/safari.yml. Every part goes on when the one before it fails; the pictures tell.
URL=https://paket-basi.expo.app; OUT=$HOME/safari; HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$OUT"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=240000
sim() { xcrun simctl "$@"; }
shot() { sim io booted screenshot "$OUT/$1.png" > /dev/null 2>&1; }
flow() {
  echo "== $1"; mkdir -p "$HOME/log-$1"
  (cd "$HOME/log-$1" && maestro test --test-output-dir "$HOME/log-$1" "$HERE/$1.yaml" 2>&1 | grep -E "FAILED|WARNED|not found" -B1)
  shot "$1-son"; (cd "$OUT" && maestro hierarchy > "$1-son.json" 2> /dev/null)
  find "$HOME/log-$1" -name "*.png" -exec cp {} "$OUT/" \;
}
again() { sim terminate booted com.apple.mobilesafari; sleep 2; sim openurl booted "$URL"; sleep 12; shot "$1"; }

sim addmedia booted "$HERE/fis-yakit.png" "$HERE/kazanc-1.png"
sim openurl booted "$URL" || exit 1; sleep 25; shot 1-acilis
for f in ${FLOWS:-tanitim kazanc fotograf ana-ekran}; do
  flow $f
  [ $f = kazanc ] && again 3-kayit-duruyor-mu
  [ $f = fotograf ] && again 4-fotograftan-sonra
done
ls "$OUT"
