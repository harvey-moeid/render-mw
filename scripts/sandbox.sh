#!/usr/bin/env bash
# Usage: sandbox.sh PROJECT_DIR OUTPUT_DIR  (ENGINE, JOB_ID, ... come from the environment)
# Only the variables listed below reach the container.
set -euo pipefail
# SANDBOX_PREBUILT=true means pull-image.sh already tagged the image from GHCR.
if [ "${SANDBOX_PREBUILT:-}" != true ]; then
  docker build --quiet --tag render-sandbox "$(dirname "$0")"
fi
NAME="render-$$"
LIMIT="${RENDER_TIMEOUT_SECONDS:-2700}"  # 45 minutes
status=0
started=$SECONDS
# --init forwards TERM to the render process; --kill-after is the fallback if it is ignored.
timeout --signal=TERM --kill-after=30s "$LIMIT" docker run --rm --init --name "$NAME" \
  --user "$(id -u):$(id -g)" --cap-drop=ALL --security-opt=no-new-privileges --shm-size=2g \
  -v "$1:/work" -v "$2:/out" \
  -e ENGINE -e JOB_ID -e RENDER_FPS -e RENDER_QUALITY -e COMPOSITION_ID -e ENTRY_FILE \
  render-sandbox || status=$?
elapsed=$((SECONDS - started))
docker rm -f "$NAME" >/dev/null 2>&1 || true
# A forced kill after the time limit also exits 137, so check the elapsed time first.
if [ "$status" -ne 0 ] && [ "$elapsed" -ge "$LIMIT" ]; then
  echo "RENDER_ERROR: Render timed out after $((LIMIT / 60)) minutes. Shorten the video or use Draft quality."
elif [ "$status" -eq 137 ]; then
  echo 'RENDER_ERROR: The renderer was killed (exit 137), usually because it ran out of memory. Use smaller assets or a shorter video.'
fi
exit "$status"
