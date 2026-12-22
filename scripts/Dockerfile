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
# The container runs as the runner's unprivileged UID, which needs to write caches here.
RUN chmod -R a+rwX /opt/home
ENTRYPOINT ["bash", "/tools/render-in-container.sh"]
