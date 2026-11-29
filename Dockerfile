# One container, one process: the backend serves the API under /api and the built SPA.
# The Node major matches `node` in mise.toml.

FROM node:26-slim AS build
WORKDIR /app
# npm ci checks every workspace's manifest against the lockfile.
COPY package.json package-lock.json tsconfig.base.json ./
COPY spec/package.json spec/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY e2e/package.json e2e/
RUN npm ci --workspace frontend
COPY frontend frontend
RUN npm run build --workspace frontend

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY spec/package.json spec/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY e2e/package.json e2e/
RUN npm ci --omit=dev --workspace backend && npm cache clean --force
# Node runs the TypeScript sources directly; the repo layout is kept, because
# app.ts reads ../../spec/openapi.yaml.
COPY backend/src backend/src
COPY spec/openapi.yaml spec/
COPY --from=build /app/frontend/dist frontend/dist
ENV PORT=8080 \
    STATIC_DIR=/app/frontend/dist
EXPOSE 8080
USER node
CMD ["node", "backend/src/server.ts"]
