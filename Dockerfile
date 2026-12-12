# syntax=docker/dockerfile:1

# ---- Build: static files of the interface ----
# Node 26 LTS, as in .nvmrc and the CI.
FROM node:26.2.0-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_BASE_PATH=ui
ARG VITE_ENABLE_PUBLISH=false
ENV VITE_BASE_PATH=${VITE_BASE_PATH} \
    VITE_ENABLE_PUBLISH=${VITE_ENABLE_PUBLISH} \
    VITE_USE_MOCK=false
RUN npm run build \
 && node scripts/third-party-licenses.mjs /app/THIRD-PARTY-LICENSES

# mainline: nginx security fixes land there first (stable lagged behind at the time of writing).
FROM nginx/nginx-unprivileged:mainline-alpine3.24
# Security fixes released since the base image was built; curl and the XML/XSLT libraries are not needed.
USER root
RUN apk upgrade --no-cache \
 && apk del --no-cache curl libxslt 2>/dev/null || true
# Registry the /api/ proxy points to.
ENV REGISTRY_URL=http://local-registry:8077
LABEL org.opencontainers.image.title="localreui" \
      org.opencontainers.image.description="Web interface of Local Registry" \
      org.opencontainers.image.licenses="Apache-2.0"
#      org.opencontainers.image.url="https://github.com/nivekalara237/localreui"
# License and notices of the interface, shipped with the image (Apache-2.0, section 4).
COPY LICENSE NOTICE /usr/share/licenses/localreui/
COPY --from=build /app/THIRD-PARTY-LICENSES /usr/share/licenses/localreui/
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html/ui
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
