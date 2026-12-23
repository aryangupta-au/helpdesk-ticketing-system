FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
# Zero runtime dependencies: copy sources only, no npm install needed.
COPY package.json ./
COPY src ./src
COPY frontend/static ./frontend/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "src/server.js"]
