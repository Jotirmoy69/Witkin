#!/bin/bash
# Checks that the iPhone app opens in a simulator and stays open; ios.yml runs it.
#
#     bash scripts/ios-simulator-check.sh boot         starts a simulator, sets PHONE for the next step
#     bash scripts/ios-simulator-check.sh open <app>   opens the app, pictures go to shots/
#
# The simulator's own tools sometimes never return on GitHub's Macs. Each call has a
# time limit here. When one fails the app is opened again, and if that fails too, once
# more after restarting the simulator. An app that closes by itself fails the check at once.

set -uo pipefail

WORK="${RUNNER_TEMP:?}/simulator"
mkdir -p "$WORK" shots

# limit <seconds> <command...>: macOS has no timeout command. Gives 142 when time runs out.
limit() {
  perl -e '
    my $seconds = shift;
    my $child = fork // exit 126;
    if (!$child) { setpgrp; exec @ARGV or exit 127; }
    $SIG{ALRM} = sub { kill "KILL", -$child, $child; exit 142; };
    alarm $seconds;
    waitpid $child, 0;
    exit($? & 127 ? 128 + ($? & 127) : $? >> 8);
  ' "$@"
}

# run <seconds> <what it does> <command...>: a simulator call that may fail or hang.
run() {
  local seconds=$1 what=$2 code=0
  shift 2
  echo "$(date +%T) $what" >&2
  limit "$seconds" "$@" || code=$?
  [ "$code" = 0 ] && return 0
  if [ "$code" = 142 ]; then
    TROUBLE="$what did not finish within $seconds seconds"
  else
    TROUBLE="$what failed with code $code"
  fi
  return 1
}

# annotate <error|warning|notice> <text>: annotations can be read without signing in.
annotate() {
  local text
  text=$(printf '%s' "$2" | cut -c1-300 | head -c 3500)
  text=${text//'%'/%25}
  text=${text//$'\r'/}
  text=${text//$'\n'/%0A}
  echo "::$1::$text"
}

boot() {
  run 600 "Starting the simulator" xcrun simctl bootstatus "$PHONE" -b
}

# The first app to open after a start is by far the slowest, as the simulator is still
# busy setting itself up. Apple's Settings goes first, so that is not held against ours.
warm_up() {
  run 300 "Opening Settings first" xcrun simctl launch "$PHONE" com.apple.Preferences > /dev/null \
    || annotate warning "$TROUBLE. That is Apple's own app, so the simulator is slow."
  limit 60 xcrun simctl terminate "$PHONE" com.apple.Preferences > /dev/null 2>&1 || true
  echo "$(date +%T) Ready: $(uptime)"
}

restart() {
  echo "$(date +%T) Restarting the simulator"
  limit 60 xcrun simctl shutdown "$PHONE" || true
  pkill -9 -f com.apple.CoreSimulator.CoreSimulatorService || true
  sleep 5
  boot && warm_up
}

# A simulator app is an ordinary process of the Mac.
alive() {
  kill -0 "$PID" 2>/dev/null
}

newest_report() {
  ls -t ~/Library/Logs/DiagnosticReports/"$NAME"*.ips 2>/dev/null | head -1
}

# Gives 0 when the app stayed open, 1 when it closed by itself, 2 when the simulator failed.
try_app() {
  PID=
  run 180 "Installing the app" xcrun simctl install "$PHONE" "$APP" || return 2
  run 300 "Opening the app" xcrun simctl launch "$PHONE" "$ID" > "$WORK/launch.txt" || {
    # The app may have crashed before the simulator could answer.
    sleep 5
    [ -z "$(newest_report)" ] || return 1
    return 2
  }
  PID=$(awk 'END { print $NF }' "$WORK/launch.txt")
  case $PID in
    '' | *[!0-9]*) PID=; TROUBLE="Opening the app gave no process number"; return 2 ;;
  esac
  local i shot
  for i in 1 2 3; do
    sleep 15
    alive || return 1
    shot=0
    run 60 "Taking picture $i" xcrun simctl io "$PHONE" screenshot "shots/try$1-$i.png" || shot=2
    alive || return 1
    [ "$shot" = 0 ] || return 2
  done
}

# The reason and the top of the stack from the newest crash report of the app.
crash_report() {
  local file
  # macOS writes the report a few seconds after the crash.
  for _ in 1 2 3 4 5 6; do
    file=$(newest_report)
    [ -n "$file" ] && break
    sleep 5
  done
  [ -n "$file" ] || { echo "macOS wrote no crash report."; return; }
  node -e '
    const text = require("fs").readFileSync(process.argv[1], "utf8");
    const report = JSON.parse(text.slice(text.indexOf("\n") + 1));
    const show = (frames = []) => frames.slice(0, 12).map((f) =>
      `  ${report.usedImages?.[f.imageIndex]?.name ?? "?"} ${f.symbol ?? "+" + f.imageOffset}`);
    const thread = report.threads?.[report.faultingThread];
    console.log([
      `Exception: ${report.exception?.type} ${report.exception?.signal ?? ""} ${report.exception?.subtype ?? ""}`,
      `Ended by: ${report.termination?.indicator ?? "?"} ${(report.termination?.reasons ?? []).join(" ")}`,
      ...Object.values(report.asi ?? {}).flat(),
      ...(report.lastExceptionBacktrace ? ["Thrown from:", ...show(report.lastExceptionBacktrace)] : []),
      `Crashed thread ${report.faultingThread} ${thread?.queue ?? thread?.name ?? ""}:`,
      ...show(thread?.frames),
    ].join("\n"));
  ' "$file" || head -c 3000 "$file"
}

# evidence <error|warning>: why it failed, in the job log and as annotations.
evidence() {
  echo "$(date +%T) Collecting what the simulator and the app said"
  # Without an answer from the simulator the process number is not known yet.
  [ -n "$PID" ] || PID=$(pgrep -f "/$NAME.app/$NAME" | head -1)
  annotate "$1" "The Mac: $(uptime)"$'\n'"$(ps -Ao %cpu,%mem,etime,comm -r | head -6 | cut -c1-120)"
  if [ -n "$PID" ] && alive; then
    # Still open, so show what it is busy with.
    annotate "$1" "The app itself was still open:"$'\n'"$(ps -o pid,stat,%cpu,%mem,etime -p "$PID" 2>&1)"
    limit 30 sample "$PID" 3 -file "$WORK/sample.txt" > /dev/null 2>&1 || true
    head -80 "$WORK/sample.txt" 2>/dev/null | sed 's/^/| /' || true
    annotate "$1" "$(grep -A 25 '^Call graph' "$WORK/sample.txt" 2>/dev/null)"
  elif [ -n "$PID$(newest_report)" ]; then
    local crash
    crash=$(crash_report 2>&1)
    printf '%s\n' "$crash" | sed 's/^/| /'
    annotate "$1" "$crash"
  fi

  df -h / | tail -1

  limit 90 xcrun simctl spawn "$PHONE" log show --last 5m --style compact \
    --predicate "process == \"$NAME\"" > "$WORK/app.log" 2>&1 || echo "The simulator log could not be read to its end."
  echo "The app's last log lines:"
  tail -150 "$WORK/app.log" | cut -c1-600 | sed 's/^/| /'
  local lines
  lines=$(grep -iE 'error|exception|fatal|terminat' "$WORK/app.log" | tail -10)
  [ -z "$lines" ] || annotate "$1" "From the app's log:"$'\n'"$lines"
}

case ${1:-} in
  boot)
    run 120 "Listing the simulators" xcrun simctl list devices available -j > "$WORK/devices.json" \
      || { annotate error "$TROUBLE."; exit 1; }
    PHONE=$(node -e '
      const all = Object.values(JSON.parse(require("fs").readFileSync(0)).devices).flat();
      console.log(all.filter((d) => d.name.startsWith("iPhone")).pop().udid);
    ' < "$WORK/devices.json") || exit 1
    echo "PHONE=$PHONE" >> "$GITHUB_ENV"
    if ! boot; then
      annotate warning "$TROUBLE. Trying once more."
      restart || { annotate error "$TROUBLE, twice. The app was not tried."; exit 1; }
    else
      warm_up
    fi
    ;;

  open)
    APP=$2
    : "${PHONE:?}"
    ID=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist") || exit 1
    NAME=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$APP/Info.plist") || exit 1
    for attempt in 1 2 3; do
      result=0
      try_app "$attempt" || result=$?
      case $result in
        0)
          annotate notice "The app opened and stayed open for 45 seconds."
          exit 0
          ;;
        1)
          annotate error "The app closed by itself within a minute of opening."
          evidence error
          exit 1
          ;;
      esac
      if [ "$attempt" = 3 ]; then
        annotate error "$TROUBLE, on the third try too."
        evidence error
        exit 1
      fi
      annotate warning "$TROUBLE. Trying again."
      evidence warning
      [ "$attempt" = 1 ] || restart || { annotate error "$TROUBLE, after a restart."; exit 1; }
    done
    ;;

  *)
    echo "Say boot or open." >&2
    exit 1
    ;;
esac
