# Railway detecta automáticamente este Dockerfile en la raíz del servicio.
FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server/ ./server/
COPY web/ ./web/

ENV NODE_ENV=production
# Railway asigna PORT dinámicamente; Node escucha en 0.0.0.0.
EXPOSE 3000
USER node
CMD ["node", "server/index.mjs"]
