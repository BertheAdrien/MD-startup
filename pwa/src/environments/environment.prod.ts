// Build de production (ng build) : la PWA et le backend sont servis par le même serveur web (Caddy),
// le backend est derrière /api (voir deploy/Caddyfile).
export const environment = {
  apiUrl: '/api',
}
