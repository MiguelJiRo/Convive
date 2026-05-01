FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

# Stage final: alpine con la build, init container que la copia al volumen compartido
FROM alpine:3.20
WORKDIR /dist
COPY --from=build /app/dist /dist
# El comando copia al volumen y termina; otro contenedor (Caddy) monta el volumen.
CMD ["sh", "-c", "mkdir -p /srv && cp -r /dist/. /srv/ && echo '[client] build copied to /srv' && tail -f /dev/null"]
