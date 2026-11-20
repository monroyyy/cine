# 04 · Frontend

Código en `frontend/` (React + Vite + TypeScript + Tailwind v4 + React Router). Funciona con **datos de prueba** por defecto y ya incluye el cliente `api/jellyfin.ts` y la pantalla `/login` (listos para activar con `VITE_BACKEND=jellyfin` cuando tengas el servidor).

## Referencia visual
Capturas en [referencias/](referencias/) (PlutoCine): tema oscuro, navbar con pastilla, hero con carrusel, filas de pósters con rating y HD, detalle y reproductor. Solo se toma el diseño; los datos y el video vienen de tu servidor.

## Ejecutar en desarrollo
```powershell
cd frontend
npm install
npm run dev        # http://localhost:5173 (también accesible por IP en la LAN)
npm run build      # genera frontend/dist
```
`JELLYFIN_URL` (opcional) define a dónde apunta el proxy `/jf` en desarrollo (por defecto `http://localhost:8096`).

## Pantallas
| Ruta | Descripción |
|---|---|
| `/` | Hero rotativo, "Continuar viendo", chips de colecciones, filas de pósters |
| `/movies`, `/shows` | Cuadrícula |
| `/details/:id` | Detalle, Ver ahora, Mi lista, temporadas y episodios |
| `/watch/:id` | Reproductor a pantalla completa |
| `/watchlist` | Mi lista (guardada en el navegador) |
| `/search?q=` | Búsqueda |

## Funciones implementadas
- Fondo de **constelaciones** (canvas) que reacciona al cursor y cambia de tono según la película del hero. Se pausa en segundo plano y respeta `prefers-reduced-motion`.
- **Chips de colecciones** con color y brillo propios.
- Pósters de 176×264 px con hover (destello, sinopsis, ▶), animación de entrada escalonada y **skeletons** de carga.
- **Continuar viendo** con barra de progreso (guardado en `localStorage`).
- **Teclado / modo TV**: flechas mueven el foco (navegación espacial), `/` busca, contorno de foco grande.
- **Reproductor** con atajos: espacio/K pausa, ←/→ ±10 s, ↑/↓ volumen, F pantalla completa, M silencio, Esc volver.

## Arquitectura del código
```
frontend/src/
  types.ts              # MediaItem, Collection y la interfaz CinemaApi
  api/index.ts          # elige el backend (hoy: mock)
  api/mock.ts           # datos de prueba
  api/jellyfin.ts       # PENDIENTE: misma interfaz CinemaApi
  hooks.ts              # useAsync, useWatchlist
  useKeyboardNav.ts     # navegación con flechas y "/"
  components/           # Navbar, Hero, Poster*, CollectionChips, ContinueRow, Constellation
  pages/                # Home, Browse (películas/series/búsqueda/lista), Details, Watch
```
Toda la UI depende solo de `CinemaApi`; para conectar Jellyfin se implementa esa interfaz y se cambia `api/index.ts` (ej. `VITE_BACKEND=jellyfin`).

## Mapeo pendiente a Jellyfin
| CinemaApi | Endpoint Jellyfin |
|---|---|
| `getFeatured`, `getShelves` | `/Users/{id}/Items/Latest`, `/Items?SortBy=...` |
| `list`, `search` | `/Items?IncludeItemTypes=Movie,Series`, `?SearchTerm=` |
| `get` | `/Users/{id}/Items/{id}`, `/Shows/{id}/Episodes` |
| `getCollections`, `inCollection` | `/Items?IncludeItemTypes=BoxSet` o etiquetas (`Tags`) |
| `streamUrl` | `/Videos/{id}/stream?static=true` (direct play) |
| Progreso / Mi lista | `/Sessions/Playing*`, `/FavoriteItems` |
| Imágenes | `/Items/{id}/Images/Primary`, `/Backdrop` |

Auth: `POST /jf/Users/AuthenticateByName`, token en `localStorage`, cabecera `X-Emby-Authorization`.

## Despliegue en el servidor
1. En la laptop: `npm run build`.
2. Copiar a la PC: `scp -r dist/* cine:/srv/cine/frontend/dist/` (o `rsync`).
3. Caddy lo sirve desde `/srv/frontend` (ver `03-servicios-docker.md`). Sin Node en el servidor.

## Pendiente
- Cliente `jellyfin.ts` y pantalla de login.
- Pantalla de perfiles.
- Color dinámico extraído del póster en el detalle.
