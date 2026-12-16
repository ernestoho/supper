#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
role=${1:-}
case "$role" in
  host) platform=ios; device='iPhone 17'; route='' ;;
  kitchen) platform=ios; device='iPad (A16)'; route='kitchen' ;;
  courier) platform=android; device='pixel_9'; route='courier' ;;
  *) echo 'usage: bash scripts/simulator.sh host|kitchen|courier' >&2; exit 2 ;;
esac
if ! curl -fsS --max-time 3 http://127.0.0.1:8787/health | grep -q '"ok":true'; then
  echo 'Start Supper with bun run table first.' >&2
  exit 1
fi
if ! curl -fsS --max-time 3 http://127.0.0.1:8097/status | grep -q 'packager-status:running'; then
  echo 'Start Metro with bunx expo start --go --localhost --port 8097 first.' >&2
  exit 1
fi
# eas writes session credentials relative to the working directory. isolate each device.
project=$PWD
work=$(mktemp -d "${TMPDIR:-/tmp}/supper-$role.XXXXXXXX")
eas_supper() { bunx eas-cli@28.5.0 "$@"; }
tunnel=''
cleanup() {
  trap - EXIT INT TERM
  if [[ -s "$work/.env.eas-simulator" ]]; then
    if ! eas_supper simulator:stop --json --non-interactive > /dev/null; then
      echo 'Check the session on expo.dev and stop it if it is still running.' >&2
    fi
  fi
  if [[ -n "$tunnel" ]]; then kill -TERM "$tunnel" 2>/dev/null || true; fi
  cd "$project"
  rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
cp app.json package.json "$work/"
ln -s "$project/node_modules" "$work/node_modules"
ln -s "$project/assets" "$work/assets"
cd "$work"
eas_supper simulator:availability --json > availability.json
bun -e 'if (!(await Bun.file("availability.json").json()).available) throw Error("Simulator capacity unavailable")'
eas_supper simulator:start --name "Supper $role" --platform "$platform" --device "$device" \
  --type agent-device --expo-go --sdk-version 58.0.0 --no-public-link \
  --egress local --egress-allow 127.0.0.1:8787 --egress-allow 127.0.0.1:8097 \
  --max-duration-minutes 14 --max-idle-time-minutes 5 --json --non-interactive > session.json
bun -e 'console.log((await Bun.file("session.json").json()).deviceRunSessionUrl)'
for attempt in {1..60}; do
  eas_supper simulator:get --json > state.json
  status=$(bun -e 'console.log((await Bun.file("state.json").json()).status)')
  case "$status" in
    IN_PROGRESS) break ;;
    STOPPED|ERRORED) exit 1 ;;
  esac
  sleep 2
done
[[ "$status" = IN_PROGRESS ]] || { echo 'Timed out waiting for the simulator.' >&2; exit 1; }
bunx eas-cli@28.5.0 simulator:egress > egress.log 2>&1 &
tunnel=$!
for attempt in {1..30}; do
  if grep -qi 'tunnel connected' egress.log; then break; fi
  kill -0 "$tunnel" 2>/dev/null || break
  sleep 1
done
grep -qi 'tunnel connected' egress.log || { echo 'Could not connect local egress.' >&2; exit 1; }
# metro expects the loopback host on both platforms, including android.
eas_supper simulator:exec bunx agent-device@0.22.5 open "exp://127.0.0.1:8097/--/$route" \
  --platform "$platform" > open.log
echo "Opened $role on $device. Press Ctrl+C to stop this session."
wait "$tunnel"
