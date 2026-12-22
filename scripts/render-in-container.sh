#!/usr/bin/env bash
# Runs inside the sandbox. /work = extracted project, /out = result. No tokens here.
set -euo pipefail
fail() { echo "RENDER_ERROR: $*"; exit 1; }

case "$ENGINE" in
  hyperframes)
    PROJECT_DIR=/work OUTPUT_DIR=/out node /tools/render-hyperframes.mjs
    ;;
  remotion)
    PKG="$(find /work -maxdepth 5 -name package.json -not -path '*/node_modules/*' -printf '%d\t%p\n' | sort -n | head -1 | cut -f2-)"
    [ -n "$PKG" ] || fail 'The Remotion ZIP must contain package.json.'
    cd "$(dirname "$PKG")"
    if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
    VERSION="$(node -p "require('remotion/package.json').version" 2>/dev/null || true)"
    [ -n "$VERSION" ] || fail 'The Remotion project must list "remotion" in its dependencies.'
    [ -x node_modules/.bin/remotion ] || npm install --no-save "@remotion/cli@$VERSION"
    [ -n "$COMPOSITION_ID" ] || fail 'A Remotion composition ID is required.'
    [[ "$ENTRY_FILE" != /* && "$ENTRY_FILE" != *'..'* ]] || fail 'Invalid Remotion entry file path.'
    [ -f "$ENTRY_FILE" ] || fail "Entry file not found: $ENTRY_FILE"
    CRF=18
    [ "$RENDER_QUALITY" = draft ] && CRF=28
    [ "$RENDER_QUALITY" = high ] && CRF=14
    # Reuse the browser in the image, only for the Remotion version the smoke test covers. Others download their own.
    BROWSER=()
    if [ "$VERSION" = 4.0.551 ] && [ -x "${PRODUCER_HEADLESS_SHELL_PATH:-}" ]; then
      BROWSER=(--browser-executable="$PRODUCER_HEADLESS_SHELL_PATH")
    fi
    npx --no-install remotion render "$ENTRY_FILE" "$COMPOSITION_ID" "/out/$JOB_ID.mp4" --codec=h264 --crf="$CRF" --log=info "${BROWSER[@]}"
    ;;
  *) fail 'Unknown engine.' ;;
esac
