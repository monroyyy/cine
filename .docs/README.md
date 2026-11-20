# Cine en casa (HomeCine)

Servidor de medios casero sobre una PC vieja con Linux (sin interfaz gráfica, administrado por SSH) y un frontend web propio inspirado en las capturas de referencia (ver `04-frontend.md`).

## Índice
| Doc | Contenido |
|---|---|
| [01-arquitectura.md](01-arquitectura.md) | Visión general, componentes, diagramas, decisiones |
| [02-servidor-linux.md](02-servidor-linux.md) | SO, instalación, SSH, seguridad, almacenamiento |
| [03-servicios-docker.md](03-servicios-docker.md) | docker-compose, Jellyfin, proxy, red |
| [04-frontend.md](04-frontend.md) | Frontend (UI de referencia, stack, pantallas, API) |
| [05-roadmap.md](05-roadmap.md) | Fases y checklist |
| [06-hardware-antiguo.md](06-hardware-antiguo.md) | Limitaciones de PC vieja, formatos, clientes, plan B |
| [referencias/](referencias/) | Capturas de referencia de UI |

## Alcance y contenido
El servidor reproduce **tu propia biblioteca** (películas/series que ya posees: discos respaldados, archivos propios, contenido libre). El frontend de referencia (PlutoCine) agrega streams de terceros; **este proyecto no lo hace**: toma solo la *estética/UX* y la conecta a tu biblioteca local. Los metadatos (pósters, sinopsis, ratings) vienen de TMDB.

## Decisiones confirmadas
- PC con 15+ años, specs desconocidas (verificar con los comandos de 06).
- Solo red local (sin HTTPS ni acceso remoto).
- Clientes: PC, celular y TV.
- Sin transcodificación: direct play con H.264/AAC.
