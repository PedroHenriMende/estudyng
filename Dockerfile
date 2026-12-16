FROM docker:29-cli AS docker-cli

FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY index.html vite.config.js tsconfig.json ./
COPY src/ ./src/
COPY server/ ./server/
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=frontend /app/dist ./dist
COPY server/ ./server/
RUN install -d -o node -g node -m 0700 /app/data
USER node
EXPOSE 3000
CMD ["node", "server/index.mjs"]
