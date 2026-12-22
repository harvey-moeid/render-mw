#!/usr/bin/env bash
# Pulls the prebuilt sandbox image. Never fails the job: sandbox.sh builds the image when this does not succeed.
set -uo pipefail
IMAGE="$(bash "$(dirname "$0")/image-ref.sh")"
echo "$GH_TOKEN" | docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin >/dev/null 2>&1
if docker pull --quiet "$IMAGE" >/dev/null 2>&1 && docker tag "$IMAGE" render-sandbox; then
  echo 'prebuilt=true' >> "$GITHUB_OUTPUT"
  echo "Using prebuilt image $IMAGE"
else
  echo 'No prebuilt image, building locally.'
fi
docker logout ghcr.io >/dev/null 2>&1 || true
