# 03 · Servicios (Docker Compose)

Ubicación en el servidor: `/srv/cine/docker-compose.yml`.

```yaml
services:
  jellyfin:
    image: jellyfin/jellyfin:latest
    container_name: jellyfin
    restart: unless-stopped
    volumes:
      - /srv/appdata/jellyfin/config:/config
      - /srv/appdata/jellyfin/cache:/cache
      - /srv/media:/media:ro
    # Aceleración por hardware (Intel iGPU), opcional:
    # devices:
    #   - /dev/dri:/dev/dri
    expose:
      - "8096"

  caddy:
    image: caddy:2
    container_name: caddy
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - ./frontend/dist:/srv/frontend:ro
      - /srv/appdata/caddy:/data
    depends_on:
      - jellyfin
```

`Caddyfile`:
```
:80 {
  root * /srv/frontend
  encode gzip

  handle /jf/* {
    uri strip_prefix /jf
    reverse_proxy jellyfin:8096
  }

  handle {
    try_files {path} /index.html
    file_server
  }
}
```

## Primer arranque
```bash
cd /srv/cine && docker compose up -d
```
Abrir `http://IP_SERVIDOR/jf/` (o temporalmente publicar 8096) para el asistente de Jellyfin: crear admin, añadir bibliotecas `/media/movies` y `/media/shows`, configurar proveedor de metadatos (TMDB).

## Operación
| Tarea | Comando |
|---|---|
| Logs | `docker compose logs -f jellyfin` |
| Actualizar | `docker compose pull && docker compose up -d` |
| Estado | `docker ps`, `htop` |

## Acceso desde la TV
La app de Jellyfin en la TV se conecta directo a `http://IP_SERVIDOR:8096`. Para eso, en el servicio `jellyfin` cambia `expose` por `ports: ["8096:8096"]` (y permite el puerto en ufw solo para la LAN).

Solo red local: no hay acceso remoto ni HTTPS.
