# 05 · Roadmap

## Fase 0 · Datos
- [ ] Verificar specs con live USB (ver 06): ¿64 bits? ¿RAM?
- [ ] Decidir SO final y si va Jellyfin (64 bits) o Plan B (nginx)

## Fase 1 · Servidor base
- [ ] Instalar Debian/Ubuntu Server sin GUI
- [ ] IP fija + hostname
- [ ] SSH con llave + alias `ssh cine`
- [ ] ufw, endurecer sshd
- [ ] Docker instalado (o paquetes nativos si hay poca RAM)

## Fase 2 · Streaming
- [ ] Estructura `/srv/media`, subir primer contenido (pre-codificado H.264/AAC)
- [ ] docker-compose: Jellyfin + Caddy
- [ ] Bibliotecas y metadatos TMDB
- [ ] Probar direct play en PC, celular y TV

## Fase 3 · Frontend
- [x] Scaffold Vite + Tailwind (responsive) + PWA (`manifest.webmanifest`)
- [x] Cliente API Jellyfin + login (`api/jellyfin.ts` + `/login`, pendiente probar contra servidor real)
- [x] Home (hero + filas + colecciones editables + continuar viendo), detalle, player (siguiente episodio + `.srt`)
- [x] Watchlist, búsqueda, filtros/orden, series/episodios
- [x] Perfil Administrador + PIN opcional + edición de metadatos e imágenes
- [x] Fondo de constelaciones, animaciones, skeletons
- [x] Atajos de teclado y navegación con flechas (modo TV)
- [ ] Build (`VITE_BACKEND=jellyfin npm run build`) y despliegue (`scp -r dist/* cine:/srv/cine/frontend/dist/`)

## Fase 4 · Extras
- [ ] App Jellyfin en TV / navegación con control remoto
- [ ] Backups automáticos
- [ ] Dominio local `cine.local` (avahi/mDNS)
