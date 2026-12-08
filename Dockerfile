# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS dependencies
WORKDIR /app

COPY package.json package-lock.json ./
# Playwright browsers are only needed for e2e tests, not for the build.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm ci --no-audit --no-fund

FROM dependencies AS build
WORKDIR /app

COPY . .
# nginx sends the Content-Security-Policy as a header, filled in at start, so
# no <meta> copy is baked in (it would block hosts added via AI_CONNECT_SRC).
RUN CSP_META=off npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime

LABEL org.opencontainers.image.title="Cyber Board Reports"
LABEL org.opencontainers.image.description="Local-first cyber security board report editor"
LABEL org.opencontainers.image.licenses="MIT"

# Extra origins AI requests may go to, e.g. a LiteLLM proxy (see README).
ENV AI_CONNECT_SRC=""

# nginx.conf is a template: at start the entrypoint fills in AI_CONNECT_SRC
# (and nothing else) and writes the result to /tmp, which stays writable in a
# read-only container. conf.d only points there.
ENV NGINX_ENVSUBST_OUTPUT_DIR=/tmp \
    NGINX_ENVSUBST_FILTER=^AI_CONNECT_SRC\$
COPY nginx.conf /etc/nginx/templates/cbr/default.conf.template
RUN echo "include /tmp/cbr/default.conf;" > /etc/nginx/conf.d/default.conf
COPY --chmod=755 docker/15-check-ai-connect-src.envsh /docker-entrypoint.d/
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
