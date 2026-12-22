#!/usr/bin/env bash
# Prints the GHCR reference of the sandbox image. The tag is a hash of the files baked into the image.
set -euo pipefail
cd "$(dirname "$0")"
HASH="$(sha256sum Dockerfile render-hyperframes.mjs render-in-container.sh | sha256sum | cut -c1-16)"
echo "ghcr.io/${GITHUB_REPOSITORY,,}-sandbox:$HASH"
