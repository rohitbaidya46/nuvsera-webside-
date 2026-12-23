# Small non-root image for the game room server (WebSocket on port 8090).
FROM node:22-alpine
WORKDIR /srv
ENV NODE_ENV=production PORT=8090
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server.mjs ./
USER node
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8090/health >/dev/null || exit 1
CMD ["node", "server.mjs"]
