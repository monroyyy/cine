# 02 · Servidor Linux (headless)

## SO recomendado
**Debian 12 (netinst, sin entorno gráfico)** o Ubuntu Server 24.04 LTS. En la instalación marca solo: *SSH server* y *standard system utilities*.

## Pasos
1. Crear USB booteable (Rufus/balenaEtcher) e instalar; particionar: `/` 30–50 GB, resto en `/srv/media` (o disco aparte).
2. IP fija: reserva DHCP en el router (recomendado) o netplan/`/etc/network/interfaces`.
3. Hostname: `cine`.
4. Instalar básicos:
   ```bash
   sudo apt update && sudo apt full-upgrade -y
   sudo apt install -y ufw curl git htop tmux ffmpeg
   ```
5. Docker: seguir <https://docs.docker.com/engine/install/debian/> y `sudo usermod -aG docker $USER`.

## SSH desde la laptop
En la laptop (Windows PowerShell):
```powershell
ssh-keygen -t ed25519
type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh usuario@IP_SERVIDOR "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"
```
Alias en `~/.ssh/config`:
```
Host cine
  HostName 192.168.1.50
  User usuario
  IdentityFile ~/.ssh/id_ed25519
```
Endurecer `/etc/ssh/sshd_config` (después de confirmar que la llave funciona):
```
PasswordAuthentication no
PermitRootLogin no
```
`sudo systemctl restart ssh`

## Firewall
```bash
sudo ufw default deny incoming
sudo ufw allow from 192.168.1.0/24 to any port 22
sudo ufw allow from 192.168.1.0/24 to any port 80
sudo ufw allow from 192.168.1.0/24 to any port 443
sudo ufw enable
```

## Laptop cerrada / ahorro
Si el servidor es laptop: en `/etc/systemd/logind.conf` `HandleLidSwitch=ignore`.

## Almacenamiento
```
/srv/media/movies/Nombre (Año)/Nombre (Año).mkv
/srv/media/shows/Serie/Season 01/Serie - S01E01.mkv
/srv/appdata/jellyfin/{config,cache}
/srv/appdata/caddy
```
Subir archivos desde la laptop: `scp` / `rsync` / SFTP (WinSCP).

## Backups
`rsync -a /srv/appdata/ /mnt/backup/appdata/` vía cron semanal. La media es reemplazable; la config no.
