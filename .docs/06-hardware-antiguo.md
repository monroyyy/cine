# 06 · Hardware antiguo (15+ años) y clientes

## Suposiciones (a verificar)
CPU Core 2 / primeras Core i o Athlon/Phenom, 2–4 GB RAM, HDD SATA, red Fast/Gigabit Ethernet, sin aceleración de video útil.

## Verificación inicial (desde un live USB o ya instalado)
```bash
lscpu | grep -E "Model name|Architecture|CPU\(s\)|Flags" | head
free -h
lsblk
lspci | grep -i -E "vga|ethernet"
```
- **Arquitectura debe ser x86_64 (64 bits).** Si es 32 bits, Jellyfin y Docker oficiales no sirven → plan B (ver abajo).
- Menos de 2 GB RAM: no usar Docker; instalar paquetes nativos.

## Regla de oro: NO transcodificar
Un CPU de hace 15 años no puede transcodificar video 1080p en tiempo real. Todo debe reproducirse en **direct play**:
- Video **H.264 (AVC) 8-bit**, perfil High, máx. 1080p
- Audio **AAC estéreo** (o AC3 si la TV lo soporta)
- Contenedor **MP4** (mejor compatibilidad con navegadores) o MKV
- Subtítulos **externos `.srt`** (los incrustados/PGS fuerzan transcodificación)

### Pre-procesar en la laptop (no en el servidor)
```powershell
ffmpeg -i entrada.mkv -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -c:a aac -b:a 160k -ac 2 -movflags +faststart salida.mp4
```
Si el archivo ya es H.264+AAC: `-c copy` (instantáneo).

## Ajustes de Jellyfin
- Panel → Reproducción: desactivar transcodificación o limitar a 1 hilo; desactivar generación de *trick-play/chapter images* (pesado).
- Escaneo de biblioteca: manual o nocturno, no en tiempo real.
- Calidad máxima por cliente = "Máxima / Auto" con direct play.

## Clientes
| Dispositivo | Cómo ver |
|---|---|
| PC | Frontend propio `http://cine.local` (navegador) |
| Celular | Frontend propio (PWA instalable) o app Jellyfin |
| TV | App **Jellyfin** (Android TV/Google TV, Fire TV, LG webOS, Samsung Tizen) o navegador de la TV. Si la TV no tiene app, usar Chromecast/Fire Stick |

El frontend propio debe ser **responsive** (móvil/desktop) y usar foco por teclado/control remoto en TV (fase posterior).

## Red
- Preferir **cable Ethernet** en el servidor. Un 1080p necesita ~5–10 Mbps por stream.
- Solo LAN → **sin HTTPS, sin Tailscale, sin port-forward**. Reserva DHCP + mDNS (`avahi-daemon`) para `cine.local`.

## Plan B si es 32 bits o <2 GB RAM
- Servidor de archivos simple: **nginx** sirviendo MP4 por HTTP (soporta *range requests*) + catálogo estático generado con un script (`catalogo.json` con metadatos de TMDB). El frontend propio reproduce directo con `<video>`. Sin Jellyfin, sin Docker; menos funciones (sin usuarios ni progreso en servidor → se guarda en `localStorage`).

## Consumo y calor
HDD y fuentes viejas consumen ~40–80 W. Configurar suspensión del disco: `sudo hdparm -S 241 /dev/sdX`.
