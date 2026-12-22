#!/usr/bin/env bash
# Usage: sandbox.sh PROJECT_DIR OUTPUT_DIR  (ENGINE, JOB_ID, ... come from the environment)
# Only the variables listed below reach the container.
set -euo pipefail
docker build --quiet --tag render-sandbox "$(dirname "$0")"
NAME="render-$$"
status=0
timeout --signal=TERM 45m docker run --rm --name "$NAME" \
  --user "$(id -u):$(id -g)" --cap-drop=ALL --security-opt=no-new-privileges --shm-size=2g \
  -v "$1:/work" -v "$2:/out" \
  -e ENGINE -e JOB_ID -e RENDER_FPS -e RENDER_QUALITY -e COMPOSITION_ID -e ENTRY_FILE \
  render-sandbox || status=$?
docker rm -f "$NAME" >/dev/null 2>&1 || true
exit "$status"
