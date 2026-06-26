# Build
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json ./
RUN npm install

COPY tsconfig.json ./
COPY src/ ./src/

# Dev stage — used by docker compose with volume mounts for hot-reload
FROM node:22-alpine AS dev
WORKDIR /app

RUN npm install -g tsx

COPY package.json ./
RUN npm install

EXPOSE 3001

CMD ["npx", "tsx", "watch", "src/index.ts"]