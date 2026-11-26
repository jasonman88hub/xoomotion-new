FROM node:22-bookworm-slim

# Chromium reads website drafts the plain fetch cannot, and captures video frames.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    chromium \
    fonts-noto-core \
    fonts-noto-cjk \
    espeak-ng \
    poppler-utils \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV CHROME_PATH=/usr/bin/chromium
ENV PUPPETEER_SKIP_DOWNLOAD=1

WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY scripts/prisma-generate.mjs ./scripts/prisma-generate.mjs
RUN npm ci
COPY . .
RUN node scripts/prisma-generate.mjs
ENV NODE_ENV=production

CMD ["npx", "tsx", "worker/index.ts"]
