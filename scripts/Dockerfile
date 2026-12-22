# Sandbox for rendering untrusted ZIP projects. Nothing secret is ever passed into this container.
FROM node:22.19.0-bookworm-slim
RUN apt-get update && apt-get install --yes --no-install-recommends \
    ca-certificates ffmpeg fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    libasound2 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 libcairo2 libcups2 libdbus-1-3 libdrm2 libgbm1 \
    libnspr4 libnss3 libpango-1.0-0 libx11-6 libxcb1 libxcomposite1 libxdamage1 libxext6 libxfixes3 libxkbcommon0 libxrandr2 \
    && rm -rf /var/lib/apt/lists/*
ENV HOME=/opt/home
RUN mkdir -p /opt/home /tools
WORKDIR /tools
RUN npm init -y >/dev/null \
    && npm install --no-audit --no-fund @hyperframes/producer@0.10.32 hyperframes@0.10.32 \
    && npx hyperframes browser ensure
COPY render-hyperframes.mjs render-in-container.sh /tools/
# Name the browser explicitly: HyperFrames ignores a cached build owned by a different UID than the one rendering.
RUN SHELL_BIN="$(find /opt/home -type f -name chrome-headless-shell | head -n 1)" && test -n "$SHELL_BIN" \
    && ln -s "$SHELL_BIN" /opt/chrome-headless-shell \
    && chmod -R a+rX /opt/home \
    && setpriv --reuid=12345 --regid=12345 --clear-groups test -x /opt/chrome-headless-shell
ENV PRODUCER_HEADLESS_SHELL_PATH=/opt/chrome-headless-shell
# The container runs as the runner's unprivileged UID, which needs a writable HOME.
ENV HOME=/tmp
ENTRYPOINT ["bash", "/tools/render-in-container.sh"]
