FROM oven/bun:1.5-alpine AS builder

WORKDIR /app

# The site shows the extension's own panel, so it needs both packages.
COPY package.json bun.lock ./
COPY demo/package.json demo/bun.lock ./demo/
RUN bun install --frozen-lockfile --ignore-scripts && bun install --cwd demo --frozen-lockfile

COPY src ./src
COPY demo ./demo
RUN bun run --cwd demo build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/demo/dist /usr/share/nginx/html

EXPOSE 80
