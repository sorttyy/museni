FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8788
COPY --chown=node:node package.json server.mjs index.html privacy.html app.js styles.css unpack-assets.mjs ./
COPY --chown=node:node asset-pack-*.json ./
USER node
RUN node unpack-assets.mjs
EXPOSE 8788
CMD ["node", "server.mjs"]
