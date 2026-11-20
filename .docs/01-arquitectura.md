# 01 · Arquitectura

## Objetivos
- Servidor headless de bajo consumo, reutilizando hardware viejo (15+ años).
- Administración 100 % por SSH desde la laptop.
- Frontend propio (catálogo tipo streaming) sobre la biblioteca local.
- Clientes: PC, celular y TV, solo en red local.
- Simple de mantener: contenedores y configuración en archivos versionables.

## Vista general

```mermaid
flowchart LR
  subgraph Clientes["Clientes - LAN"]
    L[PC / Celular<br/>Frontend web]
    TV[TV<br/>App Jellyfin o navegador]
    A[Laptop admin<br/>Terminal SSH]
  end
  subgraph Servidor["PC vieja - Linux headless"]
    P[Caddy<br/>reverse proxy :80]
    F[Frontend estático<br/>React + Vite]
    J[Jellyfin<br/>API + streaming direct play]
    M[(/srv/media<br/>movies, shows)]
    C[(/srv/appdata<br/>config y metadatos)]
  end
  T[(TMDB API<br/>metadatos)]
  L -->|HTTP| P
  TV -->|HTTP :8096 o proxy| J
  P -->|/| F
  P -->|/jf| J
  J --> M
  J --> C
  J -.->|metadatos| T
  A -->|SSH :22| Servidor
```

## Componentes

| Componente | Rol | Por qué |
|---|---|---|
| Debian 12 / Ubuntu Server LTS (64 bits) | SO | Ligero, estable, solo terminal |
| OpenSSH | Administración remota | Con llaves, sin password |
| Docker + Compose | Orquestación | Reproducible, fácil de actualizar (si hay RAM suficiente) |
| **Jellyfin** | Biblioteca, escaneo, streaming, usuarios, watchlist/progreso | Libre, sin cuenta externa, API completa |
| **Caddy** | Proxy inverso y servidor del frontend | Config mínima, un solo origen (sin CORS) |
| **Frontend (React + Vite + Tailwind)** | UI propia: home, detalle, buscar, watchlist, player | Replica la UX de referencia; consume la API de Jellyfin |

## Flujo de reproducción
1. El usuario abre `http://cine.local` y Caddy sirve el frontend.
2. El frontend pide el catálogo a `/jf` (proxy a Jellyfin) con el token del usuario.
3. Al dar *Watch Now*, el player solicita el stream a Jellyfin.
4. **Direct play**: el archivo se envía tal cual, sin transcodificar.

## Decisiones
1. **Jellyfin como backend** en vez de uno propio: el frontend es la parte "propia".
2. **Frontend estático** servido por Caddy: sin runtime Node en el servidor.
3. **Un solo origen vía proxy**: sin CORS.
4. **Solo red local**: sin exposición a internet, sin HTTPS.
5. **Direct play obligatorio**: hardware de 15+ años no transcodifica; los medios se pre-codifican en la laptop (H.264/AAC/MP4). Ver `06-hardware-antiguo.md`.
6. **Plan B** si la PC es de 32 bits o tiene menos de 2 GB de RAM: nginx + catálogo estático, sin Jellyfin.

## Riesgos
| Riesgo | Mitigación |
|---|---|
| CPU débil, transcodificación imposible | Direct play, pre-codificar con ffmpeg, subtítulos `.srt` externos |
| PC de 32 bits o poca RAM | Plan B (nginx + `catalogo.json`) |
| Fallo de disco (hardware viejo) | Backup de `/srv/appdata`; copia de la media en otro disco |
| TV sin soporte de algún códec | Pre-codificar a H.264 8-bit + AAC estéreo |
