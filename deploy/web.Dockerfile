# La PWA est construite avant (npm run build dans pwa/, fait par la CI) : l'image ne fait que la servir.
FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY pwa/dist/pwa/browser /srv
