#!/usr/bin/env bash
# Cubiq VPN – Server auf einem frischen KVM-Server einrichten und betreiben (als root).
# Läuft auf Debian 11/12/13 und Ubuntu 22.04/24.04 mit öffentlicher IPv4. Mehrfach ausführbar.
#
#   sudo bash install.sh                 einrichten bzw. aktualisieren
#   sudo cubiq-vpn status                Zustand anzeigen
#   sudo cubiq-vpn update | restart | logs [cubiq-vpn|caddy]
#   sudo cubiq-vpn token add <Name> | token list | token remove <Name>
#   sudo cubiq-vpn public on | off | status   Server für alle Cubiq Browser öffnen bzw. schließen
#   sudo cubiq-vpn admin-key                  Verwaltungsschlüssel fürs Server-Verzeichnis neu anlegen
#   sudo cubiq-vpn reconfigure           Adresse/Domain neu festlegen
#   sudo cubiq-vpn uninstall             entfernen (fragt nach; Daten nur auf zweite Rückfrage)
#
# Als Einzeiler:   curl -fsSL <raw-url>/server/install.sh | sudo bash
# Mit Befehl:      curl -fsSL <raw-url>/server/install.sh | sudo bash -s -- status
# Ohne Terminal fragt das Skript nichts und nimmt die Umgebungsvariablen CUBIQ_VPN_DOMAIN, CUBIQ_VPN_EMAIL,
# CUBIQ_VPN_LOCATION, CUBIQ_VPN_NAME, CUBIQ_VPN_TOKEN_NAME (weitere siehe .env.example) bzw. Vorgaben.
#
# TLS – einer von drei Wegen, von selbst gewählt:
#   tunnel  Der Cloudflare-Tunnel der Launcher-Website läuft auf demselben Server: dort anhängen, keine offenen Ports.
#   caddy   Eigene Domain zeigt auf den Server: Caddy holt ein Let's-Encrypt-Zertifikat (Ports 80/443).
#           Ohne Domain wird aus der öffentlichen IP eine sslip.io-Adresse abgeleitet (z. B. 203-0-113-5.sslip.io).
#   proxy   Nur wenn 80/443 schon belegt sind: der Server lauscht auf 127.0.0.1:8090, TLS macht der vorhandene
#           Webserver.
#
# Autor: PwiePixel <github@pixelcst.tech> – Cubiq Studio, https://cubiq.studio

# Die deutschen Anführungszeichen „…“ in Meldungen sind Absicht, keine verrutschten Shell-Anführungszeichen:
# shellcheck disable=SC1111
set -euo pipefail

SELF=${BASH_SOURCE[0]:-}
PATH=$PATH:/usr/local/sbin:/usr/sbin:/sbin

BASE=/opt/cubiq
SRC="$BASE/CubiqBrowser"
REPO="https://github.com/PwiePixel-Tech-Sole-proprietorship/CubiqBrowser.git"
TOKEN_FILE="$BASE/.github-token-browser"
ENV_FILE="$BASE/cubiq-vpn.env"
OVERRIDE="$BASE/cubiq-vpn.override.yml"
STATE_FILE="$BASE/.cubiq-vpn-state"
LOCK_FILE="$BASE/.cubiq-vpn.lock"
UPDATE_LOG="$BASE/cubiq-vpn-update.log"
LINK=/usr/local/bin/cubiq-vpn
UNIT_DIR=/etc/systemd/system
TIMER=cubiq-vpn-update

PROJECT=cubiq-vpn
SERVICE=cubiq-vpn
VPN_CONTAINER=cubiq-vpn
CADDY_CONTAINER=cubiq-vpn-caddy
LOCAL_PORT=8090

# Cloudflare-Tunnel der Launcher-Website (Weg „tunnel“)
CF_DIR="$BASE/cloudflared"
CF_IMAGE="cloudflare/cloudflared:latest"
CF_TUNNEL=cubiq
LAUNCHER_API="$BASE/Cubiq-Website/api"
LAUNCHER_ENV="$LAUNCHER_API/.env"
HOSTS_FILE="$BASE/tunnel-hosts"
TUNNEL_SERVICE="http://cubiq-vpn:8080"
TUNNEL_NETWORK=cubiq-api_tunnel
DEFAULT_HOST="vpn.cubiq.studio"

ARGS=("$@")
BRANCH=main
INTERACTIVE=0
RECONFIGURE=0
FRESH=0
APT_UPDATED=0
TMP=''
SELF_SUM=''
MODE=''
VHOST=''
EMAIL=''
PUBLIC_IP=''
OS_ID=''
OS_VERSION=''
OS_CODENAME=''
OS_NAME=''
ARCH=''
NEW_KEY=''
KEY_STATE=''
NEW_KEY_NAME=''
EXTERNAL_OK=1
EXTERNAL_RC=0

if [ -t 1 ]; then
  C_OK=$'\033[1;32m' C_WARN=$'\033[1;33m' C_ERR=$'\033[1;31m' C_BOLD=$'\033[1m' C_OFF=$'\033[0m'
else
  C_OK='' C_WARN='' C_ERR='' C_BOLD='' C_OFF=''
fi

say() { printf '%s==>%s %s\n' "$C_OK" "$C_OFF" "$*"; }
note() { printf '    %s\n' "$*"; }
warn() { printf '%s!!%s  %s\n' "$C_WARN" "$C_OFF" "$*" >&2; }
die() {
  printf '%sFehler:%s %s\n' "$C_ERR" "$C_OFF" "$*" >&2
  exit 1
}

# ------------------------------------------------------------------ Eingaben (immer vom Terminal, nie von stdin)

# Gibt es ein Terminal? Beim Einzeiler „curl … | sudo bash“ ist stdin das Skript selbst – gefragt wird über /dev/tty.
detect_tty() {
  INTERACTIVE=0
  if [ "${CUBIQ_VPN_NONINTERACTIVE:-0}" = 1 ]; then return 0; fi
  if { : </dev/tty; } 2>/dev/null && { : >/dev/tty; } 2>/dev/null; then INTERACTIVE=1; fi
}

# ask Variable Frage [Vorgabe] – ohne Terminal gilt die Vorgabe.
ask() {
  local __var=$1 __q=$2 __def=${3:-} __ans=''
  if [ "$INTERACTIVE" = 1 ]; then
    if [ -n "$__def" ]; then printf '%s [%s]: ' "$__q" "$__def" >/dev/tty; else printf '%s: ' "$__q" >/dev/tty; fi
    IFS= read -r __ans </dev/tty || __ans=''
  fi
  printf -v "$__var" '%s' "${__ans:-$__def}"
}

# Wie ask, aber ohne Anzeige der Eingabe (nur mit Terminal aufrufen).
ask_secret() {
  local __var=$1 __ans=''
  printf '%s: ' "$2" >/dev/tty
  IFS= read -r -s __ans </dev/tty || __ans=''
  printf '\n' >/dev/tty
  printf -v "$__var" '%s' "$__ans"
}

# confirm Frage Vorgabe(j|n) – ohne Terminal gilt die Vorgabe.
confirm() {
  local q=$1 def=${2:-n} ans='' hint='j/N'
  if [ "$def" = j ]; then hint='J/n'; fi
  if [ "$INTERACTIVE" = 1 ]; then
    printf '%s [%s]: ' "$q" "$hint" >/dev/tty
    IFS= read -r ans </dev/tty || ans=''
  fi
  case "${ans:-$def}" in j* | J* | y* | Y*) return 0 ;; *) return 1 ;; esac
}

# ------------------------------------------------------------------ kleine Helfer

# env_get Datei Schlüssel – Wert einer Zeile SCHLÜSSEL=Wert (auch in Anführungszeichen); leer, wenn es sie nicht gibt.
env_get() {
  [ -f "$1" ] || return 0
  awk -v key="$2" '
    index($0, key "=") == 1 { value = substr($0, length(key) + 2) }
    END {
      if (value ~ /^\047.*\047$/ || value ~ /^".*"$/) value = substr(value, 2, length(value) - 2)
      printf "%s", value
    }' "$1"
}

# env_set Datei Schlüssel Wert – ersetzt die Zeile oder hängt sie an; alles andere in der Datei bleibt stehen.
env_set() {
  local file=$1 tmp
  if [ ! -f "$file" ]; then (umask 077 && : >"$file"); fi
  tmp=$(mktemp "$file.XXXXXX")
  CUBIQ_KEY=$2 CUBIQ_VALUE=$3 awk '
    BEGIN { key = ENVIRON["CUBIQ_KEY"]; line = key "=\047" ENVIRON["CUBIQ_VALUE"] "\047" }
    index($0, key "=") == 1 { if (!done) print line; done = 1; next }
    { print }
    END { if (!done) print line }' "$file" >"$tmp"
  chmod 600 "$tmp"
  mv -f "$tmp" "$file"
}

# Text für die Einstellungsdatei: ohne Steuerzeichen und ohne ' " $ \ `, Ränder gekürzt.
clean_text() {
  printf '%s' "$1" | tr -d '\000-\037\177\047\042\044\134\140' | sed -e 's/^ *//' -e 's/ *$//'
}

# „https://VPN.Example.com:443/tunnel“ → „vpn.example.com“
normalize_host() {
  local h=$1
  h=${h#*://}
  h=${h%%/*}
  h=${h%%:*}
  h=$(printf '%s' "$h" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]')
  h=${h%.}
  printf '%s' "$h"
}

valid_host() {
  [ "${#1}" -le 253 ] && [[ $1 =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$ ]]
}

valid_email() { [[ $1 =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$ ]]; }

is_ipv4() {
  local IFS=. part parts
  [[ $1 =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || return 1
  read -r -a parts <<<"$1"
  for part in "${parts[@]}"; do
    if [ "$((10#$part))" -gt 255 ]; then return 1; fi
  done
  return 0
}

# Adressen, die nicht aus dem Internet erreichbar sind (privat, Loopback, Link-Local, Carrier-NAT).
is_private_ipv4() {
  case "$1" in
    0.* | 10.* | 127.* | 169.254.* | 192.168.*) return 0 ;;
    172.1[6-9].* | 172.2[0-9].* | 172.3[01].*) return 0 ;;
    100.6[4-9].* | 100.[7-9][0-9].* | 100.1[01][0-9].* | 100.12[0-7].*) return 0 ;;
    *) return 1 ;;
  esac
}

# 203.0.113.5 → 203-0-113-5.sslip.io (löst von selbst auf diese IP auf)
sslip_host() { printf '%s.sslip.io' "${1//./-}"; }

# Öffentliche IPv4 dieses Servers nach PUBLIC_IP (leer, wenn sie sich nicht ermitteln lässt).
detect_public_ip() {
  local ip url
  if [ -n "$PUBLIC_IP" ]; then return 0; fi
  ip=${CUBIQ_VPN_PUBLIC_IP:-}
  if [ -n "$ip" ]; then
    is_ipv4 "$ip" || die "CUBIQ_VPN_PUBLIC_IP=$ip ist keine IPv4-Adresse."
    PUBLIC_IP=$ip
    return 0
  fi
  # Zuerst die eigene Netzwerkkarte fragen – bei den meisten KVM-Servern liegt die öffentliche Adresse direkt an.
  ip=$(ip -4 route get 1.1.1.1 2>/dev/null |
    awk '{ for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit } }' || true)
  if is_ipv4 "$ip" && ! is_private_ipv4 "$ip"; then
    PUBLIC_IP=$ip
    return 0
  fi
  # Hinter NAT (manche Cloud-Anbieter): von außen nachsehen lassen.
  for url in https://api.ipify.org https://ipv4.icanhazip.com https://checkip.amazonaws.com; do
    ip=$(curl -4 -fsS --max-time 6 "$url" 2>/dev/null | tr -d '[:space:]' || true)
    if is_ipv4 "$ip" && ! is_private_ipv4 "$ip"; then
      PUBLIC_IP=$ip
      return 0
    fi
  done
  return 0
}

resolve_ipv4() { getent ahostsv4 "$1" 2>/dev/null | awk '{ print $1 }' | sort -u || true; }

# Liest eine sshd-Konfiguration (oder die Ausgabe von „sshd -T“) von stdin und gibt die Ports aus.
parse_ssh_ports() {
  awk '
    { sub(/#.*/, ""); sub(/=/, " "); key = tolower($1) }
    key == "port" && $2 ~ /^[0-9]+$/ { print $2 }
    key == "listenaddress" {
      a = $2
      if (a ~ /\]:[0-9]+$/) { sub(/^.*\]:/, "", a); print a }
      else if (a ~ /^[^:]+:[0-9]+$/) { sub(/^[^:]+:/, "", a); print a }
    }'
}

# Alle Ports, auf denen SSH erreichbar ist (einer je Zeile). Lieber einer zu viel als ausgesperrt.
ssh_ports() {
  local found='' conn
  if command -v sshd >/dev/null 2>&1; then
    found=$(sshd -T 2>/dev/null | parse_ssh_ports || true)
  fi
  if [ -z "$found" ]; then
    found=$(cat /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf 2>/dev/null | parse_ssh_ports || true)
  fi
  # Tatsächlich lauschende sshd-Prozesse und die laufende Sitzung (falls sudo die Variable durchreicht).
  found+=$'\n'$(ss -H -ltnp 2>/dev/null | awk '/"sshd"/ { n = split($4, a, ":"); print a[n] }' || true)
  conn=${SSH_CONNECTION:-}
  if [ -n "$conn" ]; then found+=$'\n'${conn##* }; fi
  found=$(printf '%s\n' "$found" | awk '/^[0-9]+$/ && $1 >= 1 && $1 <= 65535' | sort -un)
  printf '%s\n' "${found:-22}"
}

# Liest „ss -H -ltn“ von stdin: von außen erreichbare Ports, ohne die übergebenen („22 80 443“).
public_listen_ports() {
  awk -v skip=" $1 " '
    {
      n = split($4, a, ":"); port = a[n]
      addr = substr($4, 1, length($4) - length(port) - 1)
      if (addr ~ /^127\./ || addr == "[::1]" || index(skip, " " port " ")) next
      seen[port] = 1
    }
    END { for (p in seen) print p }' | sort -n | tr '\n' ' ' | sed 's/ $//'
}

# Befehl ausführen; seine Ausgabe erscheint nur, wenn er scheitert.
run_quiet() {
  local log
  log=$(mktemp "$TMP/run.XXXXXX")
  if "$@" >"$log" 2>&1 </dev/null; then
    rm -f "$log"
    return 0
  fi
  tail -n 30 "$log" >&2
  rm -f "$log"
  return 1
}

container_running() { [ "$(docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null || true)" = true ]; }

mode_label() {
  case "$1" in
    tunnel) printf 'Cloudflare-Tunnel' ;;
    caddy) printf "Caddy mit Let's-Encrypt-Zertifikat" ;;
    proxy) printf 'eigener Reverse-Proxy vor 127.0.0.1:%s' "$LOCAL_PORT" ;;
    *) printf '%s' "$1" ;;
  esac
}

take_lock() {
  exec 9>"$LOCK_FILE"
  flock -n 9 || die "Cubiq VPN wird gerade eingerichtet oder aktualisiert – bitte gleich noch einmal versuchen."
}

# ------------------------------------------------------------------ System prüfen

check_system() {
  local virt
  [ -r /etc/os-release ] || die "Unbekanntes System. Unterstützt werden Debian 11/12/13 und Ubuntu 22.04/24.04."
  # shellcheck source=/dev/null
  OS_ID=$(. /etc/os-release && printf '%s' "${ID:-}")
  # shellcheck source=/dev/null
  OS_VERSION=$(. /etc/os-release && printf '%s' "${VERSION_ID:-}")
  # shellcheck source=/dev/null
  OS_CODENAME=$(. /etc/os-release && printf '%s' "${VERSION_CODENAME:-}")
  # shellcheck source=/dev/null
  OS_NAME=$(. /etc/os-release && printf '%s' "${PRETTY_NAME:-$OS_ID $OS_VERSION}")

  case "$OS_ID:$OS_VERSION" in
    debian:11 | debian:12 | debian:13 | ubuntu:22.04 | ubuntu:24.04) ;;
    debian:* | ubuntu:*)
      if [ "${CUBIQ_VPN_FORCE:-0}" != 1 ]; then
        die "$OS_NAME wird nicht unterstützt (Debian 11/12/13, Ubuntu 22.04/24.04). Trotzdem: CUBIQ_VPN_FORCE=1"
      fi
      warn "$OS_NAME ist nicht getestet – es wird trotzdem fortgefahren (CUBIQ_VPN_FORCE=1)."
      ;;
    *) die "$OS_NAME wird nicht unterstützt. Der Installer läuft auf Debian 11/12/13 und Ubuntu 22.04/24.04." ;;
  esac
  if [ -z "$OS_CODENAME" ]; then
    case "$OS_ID:$OS_VERSION" in
      debian:11) OS_CODENAME=bullseye ;;
      debian:12) OS_CODENAME=bookworm ;;
      debian:13) OS_CODENAME=trixie ;;
      ubuntu:22.04) OS_CODENAME=jammy ;;
      ubuntu:24.04) OS_CODENAME=noble ;;
      *) die "Der Codename von $OS_NAME ist unbekannt – Docker lässt sich so nicht einrichten." ;;
    esac
  fi
  command -v apt-get >/dev/null 2>&1 || die "apt-get fehlt – das ist kein übliches Debian/Ubuntu."
  ARCH=$(dpkg --print-architecture)
  case "$ARCH" in
    amd64 | arm64 | armhf) ;;
    *) die "Die Architektur $ARCH wird nicht unterstützt (amd64, arm64, armhf)." ;;
  esac
  virt=$(systemd-detect-virt 2>/dev/null || true)
  case "$virt" in
    openvz | lxc | lxc-libvirt)
      warn "Dieser Server ist ein Container ($virt), kein KVM-Server – Docker läuft dort oft nicht."
      ;;
  esac
}

check_resources() {
  local dir=/var/lib/docker avail need=500 mem
  if ! command -v docker >/dev/null 2>&1; then need=1800; fi
  if [ ! -d "$dir" ]; then dir=/var/lib; fi
  if [ ! -d "$dir" ]; then dir=/; fi
  avail=$(df -Pm "$dir" 2>/dev/null | awk 'NR == 2 { print $4 }' || true)
  if [[ $avail =~ ^[0-9]+$ ]]; then
    if [ "$avail" -lt "$need" ]; then
      die "Zu wenig freier Speicherplatz unter $dir: $avail MB frei, gebraucht werden etwa $need MB."
    fi
    if [ "$avail" -lt 3000 ]; then warn "Wenig freier Speicherplatz unter $dir ($avail MB) – gut wären 3 GB."; fi
  fi
  avail=$(df -Pm "$BASE" 2>/dev/null | awk 'NR == 2 { print $4 }' || true)
  if [[ $avail =~ ^[0-9]+$ ]] && [ "$avail" -lt 200 ]; then
    die "Zu wenig freier Speicherplatz unter $BASE: $avail MB frei, gebraucht werden etwa 200 MB."
  fi
  mem=$(awk '/^MemTotal:/ { print int($2 / 1024) }' /proc/meminfo 2>/dev/null || true)
  if [[ $mem =~ ^[0-9]+$ ]] && [ "$mem" -lt 400 ]; then
    warn "Nur $mem MB Arbeitsspeicher – das Bauen kann langsam sein; empfohlen sind 512 MB oder mehr."
  fi
}

# ------------------------------------------------------------------ Pakete und Docker

apt_update() {
  if [ "$APT_UPDATED" = 1 ]; then return 0; fi
  run_quiet env DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=180 -q update ||
    die "„apt-get update“ ist fehlgeschlagen (siehe Ausgabe oben)."
  APT_UPDATED=1
}

apt_try() {
  apt_update
  run_quiet env DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=180 -y -q install "$@"
}

apt_install() { apt_try "$@" || die "Pakete ließen sich nicht installieren: $*"; }

install_packages() {
  local missing=()
  command -v curl >/dev/null 2>&1 || missing+=(curl)
  command -v git >/dev/null 2>&1 || missing+=(git)
  command -v ss >/dev/null 2>&1 || missing+=(iproute2)
  [ -e /etc/ssl/certs/ca-certificates.crt ] || missing+=(ca-certificates)
  if [ "${#missing[@]}" -gt 0 ]; then
    say "Fehlende Pakete werden installiert: ${missing[*]}"
    apt_install "${missing[@]}"
  fi
}

# Offizielles Docker-Repository einbinden (Schlüssel in /etc/apt/keyrings) – kein „curl | sh“.
add_docker_repo() {
  if grep -rqs 'download\.docker\.com' /etc/apt/sources.list /etc/apt/sources.list.d/; then return 0; fi
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/$OS_ID/gpg" -o "$TMP/docker.asc" ||
    die "Der Schlüssel des Docker-Repositorys ließ sich nicht laden (download.docker.com erreichbar?)."
  grep -q 'BEGIN PGP PUBLIC KEY BLOCK' "$TMP/docker.asc" || die "Der geladene Docker-Schlüssel ist ungültig."
  install -m 0644 "$TMP/docker.asc" /etc/apt/keyrings/docker.asc
  printf 'deb [arch=%s signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/%s %s stable\n' \
    "$ARCH" "$OS_ID" "$OS_CODENAME" >/etc/apt/sources.list.d/docker.list
  APT_UPDATED=0
}

install_docker() {
  local i
  if ! command -v docker >/dev/null 2>&1; then
    say "Docker wird installiert (offizielles Repository download.docker.com) …"
    add_docker_repo
    apt_install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  elif ! docker compose version >/dev/null 2>&1; then
    say "Docker ist da, aber „docker compose“ fehlt – das Compose-Plugin wird installiert …"
    add_docker_repo
    if ! apt_try docker-compose-plugin docker-buildx-plugin; then
      apt_try docker-compose-v2 docker-buildx || true
    fi
  fi
  docker compose version >/dev/null 2>&1 ||
    die "„docker compose“ fehlt weiterhin. Bitte das Compose-Plugin von Hand installieren und erneut starten."
  if ! docker info >/dev/null 2>&1; then
    if [ -d /run/systemd/system ]; then
      systemctl enable --now docker >/dev/null 2>&1 || true
    else
      service docker start >/dev/null 2>&1 || true
    fi
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
      if docker info >/dev/null 2>&1; then break; fi
      if [ "$i" = 15 ]; then die "Der Docker-Dienst startet nicht (systemctl status docker)."; fi
      sleep 2
    done
  fi
}

# ------------------------------------------------------------------ Code holen

# Das GitHub-Token steht nur in $TOKEN_FILE (chmod 600). Git bekommt es über einen Helfer, der die Datei erst im
# Moment der Anmeldung liest – es steht so weder in .git/config noch in der Prozessliste noch in einer Ausgabe.
# shellcheck disable=SC2016
GIT_HELPER='!f() { test "$1" = get && printf "username=x-access-token\npassword=%s\n" "$(cat "$CUBIQ_TOKEN_FILE")"; }'
GIT_HELPER+='; f'

git_remote() {
  local args=(-c credential.helper=)
  if [ -s "$TOKEN_FILE" ]; then args+=(-c "credential.helper=$GIT_HELPER"); fi
  CUBIQ_TOKEN_FILE=$TOKEN_FILE GIT_TERMINAL_PROMPT=0 GIT_ASKPASS='' SSH_ASKPASS='' git "${args[@]}" "$@"
}

save_github_token() {
  local token
  token=$(printf '%s' "$1" | tr -d '[:space:]')
  [ -n "$token" ] || return 1
  (umask 077 && printf '%s\n' "$token" >"$TOKEN_FILE")
  chmod 600 "$TOKEN_FILE"
}

fetch_code() {
  local err="$TMP/git.err" token='' attempt=0 env_token=${CUBIQ_GITHUB_TOKEN:-}
  unset CUBIQ_GITHUB_TOKEN
  say "Code wird geholt (Zweig $BRANCH) …"
  if [ ! -d "$SRC/.git" ]; then
    if [ -e "$SRC" ] && [ -n "$(ls -A "$SRC" 2>/dev/null || true)" ]; then
      die "$SRC gibt es schon, es ist aber kein Git-Verzeichnis. Bitte verschieben oder löschen."
    fi
    git -c init.defaultBranch=main init -q "$SRC"
  fi
  if ! git -C "$SRC" remote get-url origin >/dev/null 2>&1; then git -C "$SRC" remote add origin "$REPO"; fi
  # Immer die Adresse ohne Zugangsdaten – das entfernt auch ein Token, das dort von früher noch stehen könnte.
  git -C "$SRC" remote set-url origin "$REPO"
  git -C "$SRC" config core.fileMode false

  until git_remote -C "$SRC" fetch -q --depth 1 origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" 2>"$err"; do
    attempt=$((attempt + 1))
    if grep -qi "couldn't find remote ref" "$err"; then die "Den Zweig „$BRANCH“ gibt es im Repository nicht."; fi
    if ! grep -qiE 'authentication failed|could not read username|prompts disabled|not found|403|401' "$err"; then
      sed 's/^/    /' "$err" >&2
      die "Der Code ließ sich nicht holen (Netzwerk? github.com erreichbar?)."
    fi
    if [ "$attempt" = 1 ] && [ -n "$env_token" ]; then
      save_github_token "$env_token" || true
      env_token=''
      continue
    fi
    if [ -s "$TOKEN_FILE" ]; then
      warn "Das gespeicherte GitHub-Token wird nicht angenommen (abgelaufen oder ohne Zugriff?)."
    fi
    if [ "$INTERACTIVE" != 1 ] || [ "$attempt" -gt 3 ]; then
      die "Das Repository ist privat – ein GitHub-Token wird gebraucht (CUBIQ_GITHUB_TOKEN=… oder Datei $TOKEN_FILE)."
    fi
    warn "Das Repository ist privat – ein GitHub-Token wird gebraucht."
    note "GitHub → Settings → Developer settings → Fine-grained tokens: nur das Repository CubiqBrowser,"
    note "Berechtigung „Contents: Read-only“. Die Eingabe wird nicht angezeigt."
    ask_secret token "GitHub-Token"
    save_github_token "$token" || warn "Leere Eingabe."
    token=''
  done

  git -C "$SRC" checkout -q -f -B "$BRANCH" "refs/remotes/origin/$BRANCH"
  for token in docker-compose.yml docker-compose.caddy.yml docker-compose.tunnel.yml Caddyfile.template Dockerfile; do
    [ -f "$SRC/server/$token" ] || die "Im Zweig „$BRANCH“ fehlt server/$token – der richtige Zweig (CUBIQ_BRANCH)?"
  done
  if [ -f "$SRC/server/install.sh" ]; then chmod +x "$SRC/server/install.sh"; fi
}

# Hat das Holen eine andere Fassung dieses Skripts gebracht (oder kam es per Einzeiler), übernimmt die aus dem Checkout.
reexec_if_newer() {
  local new="$SRC/server/install.sh" sum
  if [ "${CUBIQ_VPN_REEXEC:-0}" = 1 ] || [ ! -f "$new" ]; then return 0; fi
  sum=$(sha256sum <"$new")
  if [ -n "$SELF_SUM" ] && [ "$sum" = "$SELF_SUM" ]; then return 0; fi
  rm -rf "$TMP"
  export CUBIQ_VPN_REEXEC=1
  exec bash "$new" ${ARGS[@]+"${ARGS[@]}"}
}

# ------------------------------------------------------------------ Compose

use_tunnel() { docker network inspect "$TUNNEL_NETWORK" >/dev/null 2>&1 && [ -d "$CF_DIR" ]; }

# Gespeicherter Weg; bei einer Einrichtung durch das frühere deploy/vpn-server.sh steht er noch nicht in der Datei.
current_mode() {
  local mode
  mode=$(env_get "$ENV_FILE" VPN_MODE)
  if [ -z "$mode" ]; then
    if use_tunnel; then mode=tunnel; else mode=proxy; fi
  fi
  printf '%s' "$mode"
}

compose() {
  local files=(-f docker-compose.yml)
  if [ -f "$OVERRIDE" ]; then files+=(-f "$OVERRIDE"); fi
  case "$(current_mode)" in
    tunnel) files+=(-f docker-compose.tunnel.yml) ;;
    caddy) files+=(-f docker-compose.caddy.yml) ;;
  esac
  (cd "$SRC/server" && docker compose -p "$PROJECT" --env-file "$ENV_FILE" "${files[@]}" "$@")
}

require_installed() {
  if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
    die "Docker fehlt – Cubiq VPN ist hier noch nicht eingerichtet. Zuerst: sudo bash install.sh"
  fi
  if [ ! -f "$ENV_FILE" ] || [ ! -f "$SRC/server/docker-compose.yml" ]; then
    die "Cubiq VPN ist auf diesem Server noch nicht eingerichtet. Zuerst: sudo bash install.sh"
  fi
}

# Härtung und Einstellungen des VPN-Containers. Die mitgelieferte docker-compose.yml kennt nur „read_only“ und
# „no-new-privileges“ und feste Werte für Name/Standort – der Rest kommt über diese Zusatzdatei dazu.
write_override() {
  local tmp="$TMP/override.yml"
  cat >"$tmp" <<'YAML'
# Von install.sh erzeugt – Änderungen hier werden beim nächsten Lauf überschrieben.
# Einstellungen stehen in /opt/cubiq/cubiq-vpn.env.
services:
  cubiq-vpn:
    environment:
      VPN_NAME: "${VPN_NAME:-Cubiq VPN}"
      VPN_LOCATION: "${VPN_LOCATION:-}"
      BLOCKED_PORTS: "${BLOCKED_PORTS:-25,465,587,2525}"
      MAX_CLIENTS_PER_TOKEN: "${MAX_CLIENTS_PER_TOKEN:-8}"
      MAX_STREAMS: "${MAX_STREAMS:-512}"
      PUBLIC_ACCESS: "${PUBLIC_ACCESS:-0}"
      PUBLIC_URL: "${PUBLIC_URL:-}"
      MAX_DEVICES: "${MAX_DEVICES:-5000}"
      ENROLL_PER_IP: "${ENROLL_PER_IP:-5}"
      MAX_TUNNELS: "${MAX_TUNNELS:-1000}"
      MAX_TUNNELS_PER_IP: "${MAX_TUNNELS_PER_IP:-30}"
      MAX_CLIENTS_PER_DEVICE: "${MAX_CLIENTS_PER_DEVICE:-3}"
      DEVICE_IDLE_DAYS: "${DEVICE_IDLE_DAYS:-90}"
    cap_drop:
      - ALL
    mem_limit: "${VPN_MEMORY:-512m}"
    pids_limit: 256
    logging:
      driver: json-file
      options:
        max-size: "5m"
        max-file: "3"
YAML
  if ! cmp -s "$tmp" "$OVERRIDE"; then install -m 0644 "$tmp" "$OVERRIDE"; fi
}

# ------------------------------------------------------------------ Ports

# Lauschende TCP-Sockets auf einem Port (leer = frei).
port_listeners() { ss -H -ltnp "sport = :$1" 2>/dev/null || true; }

port_programs() {
  local names
  names=$(sed -n 's/.*users:(("\([^"]*\)".*/\1/p' | sort -u | tr '\n' ' ' | sed 's/ $//')
  printf '%s' "${names:-unbekannt}"
}

# Belegte Web-Ports samt Programm, z. B. „80 (nginx), 443 (nginx)“. Leer = frei oder vom eigenen Caddy belegt.
web_ports_busy() {
  local port lines out=''
  if container_running "$CADDY_CONTAINER"; then return 0; fi
  for port in 80 443; do
    lines=$(port_listeners "$port")
    if [ -n "$lines" ]; then out+="${out:+, }$port ($(printf '%s\n' "$lines" | port_programs))"; fi
  done
  printf '%s' "$out"
}

require_web_ports() {
  local busy
  busy=$(web_ports_busy)
  if [ -z "$busy" ]; then return 0; fi
  warn "Belegt: Port $busy. Caddy braucht 80 und 443 für das Zertifikat."
  die "Den anderen Webserver stoppen (z. B. systemctl disable --now nginx) oder mit CUBIQ_VPN_MODE=proxy einrichten."
}

require_local_port() {
  local lines
  if container_running "$VPN_CONTAINER"; then return 0; fi
  lines=$(port_listeners "$LOCAL_PORT")
  if [ -n "$lines" ]; then
    die "Port 127.0.0.1:$LOCAL_PORT ist belegt ($(printf '%s\n' "$lines" | port_programs)) – der Server braucht ihn."
  fi
}

# ------------------------------------------------------------------ Einstellungen festlegen

choose_mode() {
  local want=${CUBIQ_VPN_MODE:-auto} busy
  case "$want" in
    tunnel | caddy | proxy)
      MODE=$want
      return 0
      ;;
    auto | '') ;;
    *) die "CUBIQ_VPN_MODE=$want kenne ich nicht (auto, caddy, tunnel, proxy)." ;;
  esac
  if use_tunnel; then
    MODE=tunnel
    say "Cloudflare-Tunnel der Launcher-Website gefunden – der VPN-Server hängt sich dort an (keine offenen Ports)."
    return 0
  fi
  busy=$(web_ports_busy)
  if [ -z "$busy" ]; then
    MODE=caddy
    return 0
  fi
  warn "Belegt: Port $busy. Dort kann Caddy kein Zertifikat holen."
  note "Entweder den anderen Webserver stoppen und neu starten – oder ihn selbst als TLS-Proxy benutzen:"
  note "er reicht dann /tunnel (WebSocket), /health, /servers, /enroll, /admin und /partners an http://127.0.0.1:$LOCAL_PORT"
  note "weiter und setzt X-Real-IP."
  if [ "$INTERACTIVE" = 1 ] &&
    confirm "Ohne eigenes TLS einrichten (nur 127.0.0.1:$LOCAL_PORT, dein Webserver davor)?" n; then
    MODE=proxy
    return 0
  fi
  die "Die Ports 80/443 sind belegt. Freigeben oder mit CUBIQ_VPN_MODE=proxy erneut starten."
}

# Zeigt die Domain wirklich hierher? Sonst warnen und nachfragen; $1 = sslip-Adresse als Ausweg (darf leer sein).
check_domain_dns() {
  local sslip=$1 ips
  if [ -z "$PUBLIC_IP" ]; then
    warn "Die öffentliche IP dieses Servers ist unbekannt – ob $VHOST hierher zeigt, wurde nicht geprüft."
    return 0
  fi
  ips=$(resolve_ipv4 "$VHOST")
  if grep -qxF "$PUBLIC_IP" <<<"$ips"; then
    say "DNS passt: $VHOST → $PUBLIC_IP"
    return 0
  fi
  if [ -z "$ips" ]; then
    warn "$VHOST lässt sich (noch) nicht auflösen – es fehlt ein A-Eintrag auf $PUBLIC_IP."
  else
    warn "$VHOST zeigt auf $(printf '%s' "$ips" | tr '\n' ' '), dieser Server hat aber $PUBLIC_IP."
    note "Bei Cloudflare: den Proxy (orange Wolke) für diesen Eintrag ausschalten – „Nur DNS“."
  fi
  note "Ohne passenden DNS-Eintrag gibt es kein Zertifikat, und der Browser kann sich nicht verbinden."
  if [ "$INTERACTIVE" != 1 ]; then
    warn "Kein Terminal – es wird trotzdem mit $VHOST fortgefahren."
    return 0
  fi
  if confirm "Trotzdem mit $VHOST fortfahren (z. B. weil der Eintrag gerade erst gesetzt wurde)?" n; then return 0; fi
  if [ -n "$sslip" ] && confirm "Stattdessen ohne Domain einrichten ($sslip)?" j; then
    VHOST=$sslip
    return 0
  fi
  die "Abgebrochen. Den DNS-Eintrag setzen und dann erneut starten."
}

# Weg „caddy“: eigene Domain oder – ohne Domain – eine sslip.io-Adresse aus der öffentlichen IP.
choose_caddy_host() {
  local want=$1 stored=$2 input sslip='' tries=0 keep=''
  detect_public_ip
  if [ -n "$PUBLIC_IP" ]; then sslip=$(sslip_host "$PUBLIC_IP"); fi
  case "$stored" in '' | *.sslip.io) ;; *) keep=$stored ;; esac
  while :; do
    tries=$((tries + 1))
    input=$want
    if [ -z "$input" ]; then
      if [ "$INTERACTIVE" = 1 ]; then
        if [ "$tries" = 1 ]; then
          say "Unter welcher Adresse soll der VPN-Server erreichbar sein?"
          note "Eigene Domain (empfohlen): vorher einen A-Eintrag auf ${PUBLIC_IP:-die IP dieses Servers} setzen."
          note "Ohne Domain geht es auch – dann wird ${sslip:-eine sslip.io-Adresse} benutzt."
        fi
        if [ -n "$keep" ]; then
          ask input "Domain, z. B. vpn.example.com („-“ = ohne Domain)" "$keep"
        else
          ask input "Domain, z. B. vpn.example.com (leer = ohne Domain)"
        fi
        if [ "$input" = - ]; then input=''; else input=$(normalize_host "$input"); fi
      else
        input=$keep
      fi
    fi
    if is_ipv4 "$input"; then
      PUBLIC_IP=$input
      sslip=$(sslip_host "$input")
      input=''
    fi
    if [ -z "$input" ]; then
      if [ -z "$sslip" ]; then
        die "Die öffentliche IPv4 dieses Servers ist unbekannt – CUBIQ_VPN_PUBLIC_IP=… oder CUBIQ_VPN_DOMAIN=… setzen."
      fi
      VHOST=$sslip
      say "Keine eigene Domain – benutzt wird $VHOST (zeigt von selbst auf die IP dieses Servers)."
      note "Das funktioniert, hängt aber am freien Dienst sslip.io und an genau dieser IP-Adresse; Zertifikate können"
      note "dort wegen der Mengenbegrenzung von Let's Encrypt auf sich warten lassen. Eine eigene Domain ist die"
      note "bessere Wahl – später umstellen mit: cubiq-vpn reconfigure"
      return 0
    fi
    if valid_host "$input"; then
      VHOST=$input
      check_domain_dns "$sslip"
      return 0
    fi
    if [ "$INTERACTIVE" != 1 ] || [ -n "$want" ] || [ "$tries" -ge 3 ]; then
      die "„$input“ ist kein gültiger Hostname (erwartet wird z. B. vpn.example.com)."
    fi
    warn "„$input“ ist kein gültiger Hostname (erwartet wird z. B. vpn.example.com)."
  done
}

choose_host() {
  local want stored
  want=$(normalize_host "${CUBIQ_VPN_DOMAIN:-}")
  stored=$(env_get "$ENV_FILE" VPN_HOST)
  case "$MODE" in
    caddy) choose_caddy_host "$want" "$stored" ;;
    tunnel)
      VHOST=$want
      if [ -z "$VHOST" ]; then
        ask VHOST "Adresse des VPN-Servers (Hostname in deiner Cloudflare-Zone)" "${stored:-$DEFAULT_HOST}"
        VHOST=$(normalize_host "$VHOST")
      fi
      valid_host "$VHOST" || die "„$VHOST“ ist kein gültiger Hostname."
      ;;
    proxy)
      VHOST=$want
      if [ -z "$VHOST" ]; then
        ask VHOST "Adresse, unter der dein Webserver den VPN-Server anbietet (z. B. vpn.example.com)" "$stored"
        VHOST=$(normalize_host "$VHOST")
      fi
      valid_host "$VHOST" || die "Für den Weg „proxy“ wird eine gültige Adresse gebraucht (CUBIQ_VPN_DOMAIN=…)."
      ;;
  esac
}

configure() {
  local stored_host stored_mode want_host want_mode reuse=0 location name
  stored_host=$(env_get "$ENV_FILE" VPN_HOST)
  stored_mode=$(env_get "$ENV_FILE" VPN_MODE)
  want_host=$(normalize_host "${CUBIQ_VPN_DOMAIN:-}")
  want_mode=${CUBIQ_VPN_MODE:-}
  if [ "$want_mode" = auto ]; then want_mode=''; fi

  # Schon eingerichtet und nichts anderes verlangt: Einstellungen übernehmen, nichts fragen.
  if [ -n "$stored_host" ] && [ -n "$stored_mode" ] && [ "$RECONFIGURE" != 1 ]; then
    reuse=1
    if [ -n "$want_host" ] && [ "$want_host" != "$stored_host" ]; then reuse=0; fi
    if [ -n "$want_mode" ] && [ "$want_mode" != "$stored_mode" ]; then reuse=0; fi
  fi

  EMAIL=${CUBIQ_VPN_EMAIL:-$(env_get "$ENV_FILE" ACME_EMAIL)}
  location=${CUBIQ_VPN_LOCATION:-$(env_get "$ENV_FILE" VPN_LOCATION)}
  name=${CUBIQ_VPN_NAME:-$(env_get "$ENV_FILE" VPN_NAME)}

  if [ "$reuse" = 1 ]; then
    FRESH=0
    MODE=$stored_mode
    VHOST=$stored_host
    say "Vorhandene Einstellungen: $VHOST ($(mode_label "$MODE")). Ändern mit: cubiq-vpn reconfigure"
  else
    FRESH=1
    choose_mode
    choose_host
    if [ "$MODE" = caddy ] && [ -z "${CUBIQ_VPN_EMAIL:-}" ]; then
      ask EMAIL "E-Mail für Let's Encrypt (freiwillig – nur für Hinweise zum Zertifikat)" "$EMAIL"
    fi
    if [ -z "${CUBIQ_VPN_LOCATION:-}" ]; then
      ask location "Standort des Servers (wird im Browser angezeigt)" "${location:-Deutschland}"
    fi
  fi

  if [ "$MODE" = tunnel ] && ! use_tunnel; then
    die "Kein Cloudflare-Tunnel auf diesem Server (Docker-Netz $TUNNEL_NETWORK und $CF_DIR fehlen)."
  fi
  EMAIL=$(printf '%s' "$EMAIL" | tr -d '[:space:]')
  if [ -n "$EMAIL" ] && ! valid_email "$EMAIL"; then
    warn "„$EMAIL“ sieht nicht nach einer E-Mail-Adresse aus – es geht ohne weiter."
    EMAIL=''
  fi
  location=$(clean_text "${location:-Deutschland}")
  name=$(clean_text "${name:-Cubiq VPN}")

  env_set "$ENV_FILE" VPN_MODE "$MODE"
  env_set "$ENV_FILE" VPN_HOST "$VHOST"
  env_set "$ENV_FILE" ACME_EMAIL "$EMAIL"
  env_set "$ENV_FILE" VPN_NAME "${name:-Cubiq VPN}"
  env_set "$ENV_FILE" VPN_LOCATION "$location"
  # Eigene Adresse fürs Server-Verzeichnis. Wirkt nur, wenn der Server für alle geöffnet ist (cubiq-vpn public on).
  env_set "$ENV_FILE" PUBLIC_URL "wss://$VHOST/tunnel"
  case "${CUBIQ_VPN_PUBLIC:-}" in
    1 | on | yes | ja) env_set "$ENV_FILE" PUBLIC_ACCESS 1 ;;
    0 | off | no | nein) env_set "$ENV_FILE" PUBLIC_ACCESS 0 ;;
  esac
  env_set "$ENV_FILE" TUNNEL_NETWORK "$TUNNEL_NETWORK"
  env_set "$ENV_FILE" CUBIQ_BRANCH "$BRANCH"
  chmod 600 "$ENV_FILE"
}

# ------------------------------------------------------------------ Firewall (nur Weg „caddy“)

ufw_active() {
  local status
  command -v ufw >/dev/null 2>&1 || return 1
  status=$(LC_ALL=C ufw status 2>/dev/null || true)
  case "$status" in "Status: active"*) return 0 ;; *) return 1 ;; esac
}

open_web_ports() {
  local rule
  for rule in 80/tcp 443/tcp 443/udp; do
    run_quiet ufw allow "$rule" || warn "Die Freigabe $rule ließ sich nicht setzen."
  done
}

# Ist ufw schon aktiv, kommen nur 80/443 dazu (bestehende Regeln, auch die für SSH, bleiben wie sie sind).
# Sonst wird ufw nur auf Wunsch eingeschaltet – und dann zuerst der SSH-Port freigegeben.
setup_firewall() {
  local want=${CUBIQ_VPN_UFW:-} ports others port
  if [ "$MODE" != caddy ]; then return 0; fi
  if [ "$want" = 0 ]; then
    note "Die Firewall bleibt unverändert (CUBIQ_VPN_UFW=0) – 80/tcp und 443/tcp müssen von außen erreichbar sein."
    return 0
  fi
  if ufw_active; then
    say "Die Firewall (ufw) ist aktiv – 80/tcp, 443/tcp und 443/udp werden freigegeben."
    open_web_ports
    return 0
  fi
  if [ -z "$want" ]; then
    if [ "$FRESH" != 1 ]; then return 0; fi
    if confirm "Firewall (ufw) einschalten? Von außen erreichbar bleiben dann nur SSH, 80 und 443" n; then
      want=1
    else
      want=0
    fi
  fi
  if [ "$want" != 1 ]; then return 0; fi

  ports=$(ssh_ports)
  others=$(ss -H -ltn 2>/dev/null | public_listen_ports "$(printf '%s' "$ports" | tr '\n' ' ') 80 443" || true)
  if [ -n "$others" ]; then
    warn "Auf diesem Server lauschen noch andere Dienste (Ports: $others). ufw sperrt sie von außen."
    if [ "$INTERACTIVE" = 1 ] && ! confirm "ufw trotzdem einschalten?" n; then
      note "Die Firewall bleibt unverändert."
      return 0
    fi
  fi
  if ! command -v ufw >/dev/null 2>&1; then apt_install ufw; fi
  while IFS= read -r port; do
    if [ -z "$port" ]; then continue; fi
    run_quiet ufw allow "$port/tcp" || die "Der SSH-Port $port ließ sich nicht freigeben – ufw bleibt aus."
  done <<<"$ports"
  open_web_ports
  run_quiet ufw --force enable || die "ufw ließ sich nicht einschalten."
  say "Firewall aktiv – erlaubt: SSH ($(printf '%s' "$ports" | tr '\n' ' ' | sed 's/ $//')), 80/tcp, 443/tcp, 443/udp."
}

# ------------------------------------------------------------------ Starten

show_logs_and_die() {
  compose logs --no-color --tail 30 "$SERVICE" >&2 2>/dev/null </dev/null || true
  die "$1"
}

# Baut nur, wenn sich server/ geändert hat (oder wöchentlich, damit das Grund-Image aktuell bleibt), startet die
# Container und räumt das jeweils abgelöste Image weg. Fremde Images werden nicht angefasst.
start_stack() {
  local tree caddyfile now built old_vpn old_caddy caddy_id='' new need_build=0
  tree=$(git -C "$SRC" rev-parse HEAD:server 2>/dev/null || true)
  caddyfile=$(git -C "$SRC" rev-parse HEAD:server/Caddyfile.template 2>/dev/null || true)
  now=$(date +%s)
  built=$(env_get "$STATE_FILE" built_at)
  if ! [[ $built =~ ^[0-9]+$ ]]; then built=0; fi
  old_vpn=$(docker inspect -f '{{.Image}}' "$VPN_CONTAINER" 2>/dev/null || true)
  old_caddy=$(docker inspect -f '{{.Image}}' "$CADDY_CONTAINER" 2>/dev/null || true)
  if container_running "$CADDY_CONTAINER"; then
    caddy_id=$(docker inspect -f '{{.Id}}' "$CADDY_CONTAINER" 2>/dev/null || true)
  fi

  if [ -z "$old_vpn" ] || [ -z "$tree" ] || [ "$tree" != "$(env_get "$STATE_FILE" tree)" ]; then
    need_build=1
  elif [ $((now - built)) -gt $((7 * 86400)) ]; then
    need_build=1
  fi
  if [ "$need_build" = 1 ]; then
    say "Der VPN-Server wird gebaut …"
    run_quiet compose build --pull "$SERVICE" || die "Das Bauen ist fehlgeschlagen (siehe Ausgabe oben)."
    env_set "$STATE_FILE" tree "$tree"
    env_set "$STATE_FILE" built_at "$now"
  else
    note "Kein neuer Stand – es wird nichts neu gebaut."
  fi
  if [ "$MODE" = caddy ]; then
    run_quiet compose pull -q caddy ||
      warn "Das Caddy-Image ließ sich nicht aktualisieren – das vorhandene wird benutzt."
  fi

  say "Container werden gestartet …"
  run_quiet compose up -d --remove-orphans || die "Der Start ist fehlgeschlagen (siehe Ausgabe oben)."

  # Eine geänderte Caddy-Konfiguration liest ein weiterlaufender Container erst nach einem Neustart.
  if [ "$MODE" = caddy ]; then
    if [ -n "$caddy_id" ] && [ "$caddyfile" != "$(env_get "$STATE_FILE" caddyfile)" ] &&
      [ "$caddy_id" = "$(docker inspect -f '{{.Id}}' "$CADDY_CONTAINER" 2>/dev/null || true)" ]; then
      run_quiet compose restart caddy || warn "Caddy ließ sich nicht neu starten."
    fi
    env_set "$STATE_FILE" caddyfile "$caddyfile"
  fi

  new=$(docker inspect -f '{{.Image}}' "$VPN_CONTAINER" 2>/dev/null || true)
  if [ -n "$old_vpn" ] && [ -n "$new" ] && [ "$old_vpn" != "$new" ]; then
    docker image rm "$old_vpn" >/dev/null 2>&1 || true
  fi
  new=$(docker inspect -f '{{.Image}}' "$CADDY_CONTAINER" 2>/dev/null || true)
  if [ -n "$old_caddy" ] && [ "$old_caddy" != "$new" ]; then
    docker image rm "$old_caddy" >/dev/null 2>&1 || true
  fi
  docker image prune -f --filter "label=com.docker.compose.project=$PROJECT" >/dev/null 2>&1 || true
}

# Wartet, bis der Server lokal antwortet (bis zu $1 Sekunden).
wait_healthy() {
  local limit=${1:-60} out start=$SECONDS
  while :; do
    out=$(curl -fsS --max-time 3 "http://127.0.0.1:$LOCAL_PORT/health" 2>/dev/null || true)
    case "$out" in *'"service":"cubiq-vpn"'*) return 0 ;; esac
    if [ $((SECONDS - start)) -ge "$limit" ]; then return 1; fi
    sleep 2
  done
}

# ------------------------------------------------------------------ Weg „tunnel“ (Cloudflare, Launcher-Website)

# Die drei folgenden Helfer lesen die config.yml von cloudflared von stdin.
ingress_has_host() {
  CUBIQ_HOST=$1 awk '
    { a = $2; b = $3; gsub(/["\047]/, "", a); gsub(/["\047]/, "", b) }
    BEGIN { host = ENVIRON["CUBIQ_HOST"] }
    ($1 == "hostname:" && a == host) || ($1 == "-" && $2 == "hostname:" && b == host) { found = 1 }
    END { exit !found }'
}

# Trägt den Hostnamen vor der abschließenden 404-Regel ein; Rückgabe 3, wenn es diese Regel nicht gibt.
ingress_add_host() {
  CUBIQ_HOST=$1 CUBIQ_SERVICE=$2 awk '
    /^[ \t]*-[ \t]*service:[ \t]*http_status:404/ && !done {
      match($0, /^[ \t]*/)
      indent = substr($0, 1, RLENGTH)
      print indent "- hostname: " ENVIRON["CUBIQ_HOST"]
      print indent "  service: " ENVIRON["CUBIQ_SERVICE"]
      done = 1
    }
    { print }
    END { if (!done) exit 3 }'
}

ingress_remove_host() {
  CUBIQ_HOST=$1 awk '
    skip && $1 == "service:" { skip = 0; next }
    { skip = 0; b = $3; gsub(/["\047]/, "", b) }
    $1 == "-" && $2 == "hostname:" && b == ENVIRON["CUBIQ_HOST"] { skip = 1; next }
    { print }'
}

restart_cloudflared() {
  if ! (cd "$LAUNCHER_API" 2>/dev/null && docker compose restart cloudflared >/dev/null 2>&1 </dev/null); then
    warn "cloudflared bitte neu starten, damit die Änderung gilt."
  fi
}

# Hostnamen im Tunnel der Launcher-Website eintragen (gleiches Verfahren wie die Studio-Seite).
tunnel_route() {
  local host=$VHOST config="$CF_DIR/config.yml" tmp="$TMP/cf-config.yml"
  if [ -n "$(env_get "$LAUNCHER_ENV" TUNNEL_TOKEN)" ]; then
    warn "Der Tunnel wird im Cloudflare-Dashboard verwaltet: Networks → Tunnels → dein Tunnel → Public Hostname"
    warn "  $host → Service HTTP → cubiq-vpn:8080"
    return 0
  fi
  if [ ! -f "$config" ]; then
    warn "Keine Tunnel-Konfiguration ($config) – den Hostnamen $host bitte selbst eintragen."
    return 0
  fi
  if docker run --rm -v "$CF_DIR:/home/nonroot/.cloudflared" "$CF_IMAGE" tunnel route dns "$CF_TUNNEL" "$host" \
    >/dev/null 2>&1 </dev/null; then
    say "DNS: $host → Tunnel"
  else
    warn "Der DNS-Eintrag für $host wurde nicht gesetzt (gibt es ihn schon?)."
  fi
  touch "$HOSTS_FILE"
  if ! awk -v host="$host" '$1 == host { found = 1 } END { exit !found }' "$HOSTS_FILE"; then
    printf '%s %s\n' "$host" "$TUNNEL_SERVICE" >>"$HOSTS_FILE"
  fi
  if ingress_has_host "$host" <"$config"; then return 0; fi
  if ! ingress_add_host "$host" "$TUNNEL_SERVICE" <"$config" >"$tmp"; then
    warn "config.yml hat ein unbekanntes Format – $host → $TUNNEL_SERVICE bitte selbst eintragen."
    return 0
  fi
  cat "$tmp" >"$config"
  say "Cloudflare-Tunnel: $host → Cubiq VPN"
  restart_cloudflared
}

tunnel_unroute() {
  local host=$1 config="$CF_DIR/config.yml" tmp="$TMP/cf-config.yml"
  if [ -f "$HOSTS_FILE" ]; then
    awk -v host="$host" '$1 != host' "$HOSTS_FILE" >"$tmp" || true
    cat "$tmp" >"$HOSTS_FILE"
  fi
  if [ -f "$config" ] && ingress_has_host "$host" <"$config"; then
    ingress_remove_host "$host" <"$config" >"$tmp"
    cat "$tmp" >"$config"
    restart_cloudflared
  fi
  note "Der DNS-Eintrag $host bleibt in Cloudflare bestehen – dort bei Bedarf löschen."
}

# ------------------------------------------------------------------ Erreichbarkeit von außen

# Fragt https://<Adresse>/health ab, bis zu $2 Sekunden lang. Der Weg führt über die öffentliche Adresse – eine
# Firewall beim Anbieter, die nur Fremde aussperrt, fällt dabei allerdings nicht auf.
check_external() {
  local host=$1 limit=${2:-0} out start=$SECONDS
  while :; do
    EXTERNAL_RC=0
    out=$(curl -fsS --max-time 8 "https://$host/health" 2>/dev/null) || EXTERNAL_RC=$?
    case "$out" in *'"service":"cubiq-vpn"'*) return 0 ;; esac
    if [ $((SECONDS - start)) -ge "$limit" ]; then return 1; fi
    sleep 5
  done
}

curl_reason() {
  case "$1" in
    0) printf 'dort antwortet etwas anderes als der VPN-Server' ;;
    6) printf 'der Name lässt sich nicht auflösen' ;;
    7) printf 'Verbindung abgelehnt' ;;
    22) printf 'der Server antwortet mit einem Fehler' ;;
    28) printf 'Zeitüberschreitung' ;;
    35 | 51 | 58 | 59 | 60) printf 'kein gültiges TLS-Zertifikat' ;;
    *) printf 'curl-Fehler %s' "$1" ;;
  esac
}

explain_unreachable() {
  local ips errors
  warn "https://$VHOST/health ist nicht erreichbar ($(curl_reason "$EXTERNAL_RC")). Häufige Ursachen:"
  case "$MODE" in
    caddy)
      detect_public_ip
      ips=$(resolve_ipv4 "$VHOST" | tr '\n' ' ' | sed 's/ $//')
      note "- Firewall beim Anbieter (Cloud-Firewall, Sicherheitsgruppe): 80/tcp und 443/tcp müssen offen sein."
      note "- DNS: $VHOST zeigt auf ${ips:-nichts} – dieser Server hat ${PUBLIC_IP:-eine unbekannte IP}."
      note "- Cloudflare-Proxy (orange Wolke) ist eingeschaltet – für diesen Eintrag auf „Nur DNS“ stellen."
      note "- Let's Encrypt hat das Zertifikat noch nicht ausgestellt (Mengenbegrenzung, bei sslip.io häufiger)."
      note "Caddy versucht es von selbst weiter. Später prüfen: cubiq-vpn status – Meldungen: cubiq-vpn logs caddy"
      errors=$(compose logs --no-color --tail 200 caddy 2>/dev/null </dev/null |
        grep -i '"level":"error"' | tail -n 3 | cut -c1-400 || true)
      if [ -n "$errors" ]; then
        note "Letzte Fehlermeldungen von Caddy:"
        printf '%s\n' "$errors" | sed 's/^/      /'
      fi
      ;;
    tunnel)
      note "- Der Hostname ist im Cloudflare-Tunnel noch nicht eingetragen ($VHOST → http://cubiq-vpn:8080)."
      note "- Der neue DNS-Eintrag braucht noch einen Moment."
      note "- cloudflared läuft nicht (docker ps) oder wurde nach der Änderung nicht neu gestartet."
      note "Später prüfen: cubiq-vpn status"
      ;;
  esac
}

verify_external() {
  EXTERNAL_OK=1
  if [ "$MODE" = proxy ]; then return 0; fi
  say "Prüfe https://$VHOST/health (das erste Zertifikat kann ein, zwei Minuten brauchen) …"
  if check_external "$VHOST" 150; then
    say "Von außen erreichbar."
    return 0
  fi
  EXTERNAL_OK=0
  explain_unreachable
}

# ------------------------------------------------------------------ Zugangsschlüssel

# Legt den ersten Schlüssel an, falls es noch keinen gibt. Er wird nur in der Zusammenfassung gezeigt, nie geloggt.
first_key() {
  local list name out
  if ! list=$(compose exec -T "$SERVICE" node server.mjs token list 2>/dev/null </dev/null); then
    warn "Die Zugangsschlüssel ließen sich nicht abfragen – später: cubiq-vpn token add <Name>"
    KEY_STATE=unknown
    return 0
  fi
  case "$list" in '' | 'Noch keine'*) ;; *) return 0 ;; esac
  name=${CUBIQ_VPN_TOKEN_NAME:-}
  if [ -z "$name" ]; then ask name "Name für den ersten Zugangsschlüssel (z. B. dein Name oder Gerät)" "browser"; fi
  name=$(clean_text "$name")
  name=${name:-browser}
  if ! out=$(compose exec -T "$SERVICE" node server.mjs token add "$name" 2>&1 </dev/null); then
    warn "Der Zugangsschlüssel ließ sich nicht anlegen – später: cubiq-vpn token add <Name>"
    KEY_STATE=unknown
    return 0
  fi
  NEW_KEY=$(printf '%s\n' "$out" | grep -o 'cvpn_[A-Za-z0-9_-]\{16,\}' | head -n 1 || true)
  NEW_KEY_NAME=$name
}

# ------------------------------------------------------------------ Befehl „cubiq-vpn“ und tägliche Updates

install_link() {
  if [ ! -f "$SRC/server/install.sh" ]; then return 0; fi
  chmod +x "$SRC/server/install.sh"
  ln -sfn "$SRC/server/install.sh" "$LINK"
}

write_units() {
  cat >"$TMP/$TIMER.service" <<UNIT
[Unit]
Description=Cubiq VPN – automatische Aktualisierung
Documentation=https://cubiq.studio
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=oneshot
Environment=HOME=/root CUBIQ_VPN_AUTO=1 CUBIQ_VPN_NONINTERACTIVE=1
ExecStart=/bin/bash $SRC/server/install.sh update
Nice=10
TimeoutStartSec=1800
UNIT
  cat >"$TMP/$TIMER.timer" <<UNIT
[Unit]
Description=Cubiq VPN – täglich nach Aktualisierungen sehen

[Timer]
OnCalendar=*-*-* 03:30:00
RandomizedDelaySec=3h
Persistent=true

[Install]
WantedBy=timers.target
UNIT
  local unit changed=0
  for unit in "$TIMER.service" "$TIMER.timer"; do
    if ! cmp -s "$TMP/$unit" "$UNIT_DIR/$unit"; then
      install -m 0644 "$TMP/$unit" "$UNIT_DIR/$unit"
      changed=1
    fi
  done
  if [ "$changed" = 1 ]; then systemctl daemon-reload >/dev/null 2>&1 || true; fi
}

install_timer() {
  if [ "${CUBIQ_VPN_AUTOUPDATE:-1}" = 0 ]; then
    note "Automatische Updates sind abgewählt (CUBIQ_VPN_AUTOUPDATE=0) – von Hand: cubiq-vpn update"
    return 0
  fi
  if [ ! -d /run/systemd/system ]; then
    warn "Kein systemd – automatische Updates werden nicht eingerichtet (von Hand: cubiq-vpn update)."
    return 0
  fi
  write_units
  systemctl enable --now "$TIMER.timer" >/dev/null 2>&1 || warn "Der Update-Timer ließ sich nicht einschalten."
}

remove_timer() {
  if [ -d /run/systemd/system ]; then systemctl disable --now "$TIMER.timer" >/dev/null 2>&1 || true; fi
  rm -f "$UNIT_DIR/$TIMER.service" "$UNIT_DIR/$TIMER.timer"
  if [ -d /run/systemd/system ]; then systemctl daemon-reload >/dev/null 2>&1 || true; fi
}

# Läuft das Update über den Timer, geht die Ausgabe in ein Protokoll, das auf rund 1000 Zeilen begrenzt bleibt.
auto_log() {
  if [ "${CUBIQ_VPN_AUTO:-0}" != 1 ]; then return 0; fi
  if [ -f "$UPDATE_LOG" ] && [ "$(wc -l <"$UPDATE_LOG")" -gt 2000 ]; then
    tail -n 1000 "$UPDATE_LOG" >"$TMP/update.log"
    cat "$TMP/update.log" >"$UPDATE_LOG"
  fi
  exec >>"$UPDATE_LOG" 2>&1
  chmod 600 "$UPDATE_LOG"
  printf -- '--- %s ---\n' "$(date '+%Y-%m-%d %H:%M:%S')"
}

# ------------------------------------------------------------------ Befehle

summary() {
  local line='════════════════════════════════════════════════════════════════════════════'
  printf '\n%s%s%s\n\n' "$C_BOLD" "$line" "$C_OFF"
  if [ "$EXTERNAL_OK" = 1 ]; then
    printf '  %sCubiq VPN ist eingerichtet.%s\n\n' "$C_OK" "$C_OFF"
  else
    printf '  %sCubiq VPN läuft, ist von außen aber noch nicht erreichbar (siehe oben).%s\n\n' "$C_WARN" "$C_OFF"
  fi
  printf '  Adresse:     %swss://%s/tunnel%s\n' "$C_BOLD" "$VHOST" "$C_OFF"
  if [ -n "$NEW_KEY" ]; then
    printf '  Schlüssel:   %s%s%s\n' "$C_BOLD" "$NEW_KEY" "$C_OFF"
    printf '               für „%s“ – wird nur dieses eine Mal angezeigt, jetzt kopieren!\n' "$NEW_KEY_NAME"
  elif [ "$KEY_STATE" = unknown ]; then
    printf '  Schlüssel:   noch keiner angelegt – nachholen mit: cubiq-vpn token add <Name>\n'
  else
    printf '  Schlüssel:   schon angelegt (cubiq-vpn token list) – ein neuer: cubiq-vpn token add <Name>\n'
  fi
  printf '\n  Im Cubiq Browser eintragen: Menü → Admin-Bereich → VPN-Server → Server hinzufügen\n'
  if [ "$MODE" = proxy ]; then
    printf '\n  Noch zu tun: Dein Webserver muss https://%s/tunnel (WebSocket), /health, /servers,\n' "$VHOST"
    printf '  /enroll, /admin und /partners an http://127.0.0.1:%s weiterreichen und die Adresse des Browsers\n' "$LOCAL_PORT"
    printf '  als X-Real-IP mitgeben.\n'
  fi
  printf '\n  Der VPN-Server protokolliert keine Ziele (besuchte Seiten). Festgehalten werden nur Anmeldungen\n'
  printf '  (Name des Schlüssels, IP-Adresse des Browsers) und Fehler.\n'
  printf '\n  Befehle:  sudo cubiq-vpn status | update | restart | logs | uninstall\n'
  printf '            sudo cubiq-vpn token add <Name> | token list | token remove <Name>\n'
  printf '            sudo cubiq-vpn public on | off | status   (Server für alle Cubiq Browser öffnen)\n'
  if [ "$(env_get "$ENV_FILE" PUBLIC_ACCESS)" = 1 ]; then
    printf '\n  Für alle geöffnet: Jeder Cubiq Browser darf sich selbst anmelden. Verwaltungsschlüssel fürs\n'
    printf '  Server-Verzeichnis: sudo cubiq-vpn admin-key\n'
  fi
  if [ -f "$UNIT_DIR/$TIMER.timer" ]; then
    printf '  Updates:  täglich von selbst (%s.timer), Protokoll: %s\n' "$TIMER" "$UPDATE_LOG"
  fi
  printf '\n%s%s%s\n' "$C_BOLD" "$line" "$C_OFF"
}

cmd_setup() {
  take_lock
  say "Cubiq VPN wird eingerichtet …"
  check_system
  check_resources
  install_packages
  install_docker
  fetch_code
  reexec_if_newer
  install_link # früh, damit „cubiq-vpn logs“ auch dann geht, wenn der Start gleich scheitert
  configure
  if [ "$MODE" = caddy ]; then require_web_ports; fi
  require_local_port
  setup_firewall
  write_override
  start_stack
  wait_healthy 90 ||
    show_logs_and_die "Der VPN-Server antwortet nicht auf 127.0.0.1:$LOCAL_PORT (Ausgabe oben, mehr: cubiq-vpn logs)."
  if [ "$MODE" = tunnel ]; then tunnel_route; fi
  install_link
  install_timer
  verify_external
  first_key
  summary
  if [ "$EXTERNAL_OK" != 1 ]; then return 3; fi
}

cmd_update() {
  require_installed
  take_lock
  auto_log
  check_resources
  fetch_code
  reexec_if_newer
  MODE=$(current_mode)
  VHOST=$(env_get "$ENV_FILE" VPN_HOST)
  write_override
  start_stack
  wait_healthy 90 || show_logs_and_die "Der VPN-Server antwortet nach dem Update nicht (mehr: cubiq-vpn logs)."
  install_link
  # Der Timer wird nur aufgefrischt, nicht (wieder) eingeschaltet – wer ihn abgestellt hat, behält das.
  if [ -f "$UNIT_DIR/$TIMER.timer" ] && [ -d /run/systemd/system ]; then write_units; fi
  say "Aktuell: Stand $(git -C "$SRC" rev-parse --short HEAD 2>/dev/null || printf '?') von „$BRANCH“."
}

cmd_status() {
  require_installed
  local mode host next
  mode=$(current_mode)
  host=$(env_get "$ENV_FILE" VPN_HOST)
  printf '%sCubiq VPN%s\n' "$C_BOLD" "$C_OFF"
  printf '  Adresse:  wss://%s/tunnel\n' "$host"
  printf '  Weg:      %s\n' "$(mode_label "$mode")"
  printf '  Stand:    %s (Zweig %s)\n\n' "$(git -C "$SRC" rev-parse --short HEAD 2>/dev/null || printf '?')" "$BRANCH"
  compose ps </dev/null || true
  printf '\n'
  if wait_healthy 0; then
    say "Der Server antwortet lokal (127.0.0.1:$LOCAL_PORT)."
  else
    warn "Der Server antwortet lokal nicht – cubiq-vpn logs"
  fi
  if [ "$mode" != proxy ]; then
    MODE=$mode
    VHOST=$host
    if check_external "$host" 0; then say "Von außen erreichbar: https://$host/health"; else explain_unreachable; fi
  fi
  if [ -d /run/systemd/system ] && systemctl is-enabled --quiet "$TIMER.timer" 2>/dev/null; then
    next=$(systemctl show "$TIMER.timer" -p NextElapseUSecRealtime --value 2>/dev/null || true)
    say "Automatische Updates sind an${next:+ – nächster Lauf: $next}."
  else
    note "Automatische Updates sind aus (von Hand: cubiq-vpn update)."
  fi
  printf '\nZugangsschlüssel:\n'
  compose exec -T "$SERVICE" node server.mjs token list </dev/null || warn "Nicht abfragbar – läuft der Server?"
}

cmd_token() {
  require_installed
  case "${1:-}" in
    add | remove) [ -n "${2:-}" ] || die "Der Name fehlt: cubiq-vpn token $1 <Name>" ;;
    list) ;;
    *) die "Verwendung: cubiq-vpn token add <Name> | token list | token remove <Name>" ;;
  esac
  container_running "$VPN_CONTAINER" || die "Der VPN-Server läuft nicht (cubiq-vpn status, cubiq-vpn restart)."
  compose exec -T "$SERVICE" node server.mjs token "$@" </dev/null
  if [ "$1" = add ]; then printf 'Adresse des Servers: wss://%s/tunnel\n' "$(env_get "$ENV_FILE" VPN_HOST)"; fi
}

# Server für alle Cubiq Browser öffnen oder schließen. Geöffnet darf sich jeder Browser selbst anmelden (eigener
# Geräteschlüssel), und der Server nennt sich im Verzeichnis (https://<Adresse>/servers).
cmd_public() {
  require_installed
  local host state
  host=$(env_get "$ENV_FILE" VPN_HOST)
  state=$(env_get "$ENV_FILE" PUBLIC_ACCESS)
  case "${1:-status}" in
    on)
      take_lock
      env_set "$ENV_FILE" PUBLIC_ACCESS 1
      env_set "$ENV_FILE" PUBLIC_URL "wss://$host/tunnel"
      write_override
      compose up -d </dev/null
      say "Der Server ist jetzt für alle Cubiq Browser geöffnet (wss://$host/tunnel)."
      note "Jeder Browser meldet sich selbst an. Fremde surfen dann mit der IP-Adresse dieses Servers –"
      note "für das, was darüber läuft, kann dich dein Anbieter ansprechen. Schließen: cubiq-vpn public off"
      note "Verwaltungsschlüssel fürs Server-Verzeichnis (für den Admin-Bereich des Browsers): cubiq-vpn admin-key"
      if [ "$(current_mode)" = proxy ]; then
        warn "Dein eigener Webserver muss dafür außer /tunnel und /health auch /servers, /enroll, /admin und /partners"
        note "an http://127.0.0.1:$LOCAL_PORT weiterreichen (und X-Real-IP setzen) – sonst erreicht kein Browser die Anmeldung."
      fi
      ;;
    off)
      take_lock
      env_set "$ENV_FILE" PUBLIC_ACCESS 0
      write_override
      compose up -d </dev/null
      say "Der Server ist wieder geschlossen: Nur Browser mit einem Zugangsschlüssel (cubiq-vpn token …) kommen hinein."
      ;;
    status)
      if [ "$state" = 1 ]; then
        printf 'Für alle geöffnet: ja (wss://%s/tunnel)\n' "$host"
        if container_running "$VPN_CONTAINER"; then
          printf 'Server-Verzeichnis:\n'
          compose exec -T "$SERVICE" node server.mjs servers </dev/null || true
        fi
      else
        printf 'Für alle geöffnet: nein (öffnen: cubiq-vpn public on)\n'
      fi
      ;;
    *) die "Verwendung: cubiq-vpn public on | off | status" ;;
  esac
}

cmd_admin_key() {
  require_installed
  container_running "$VPN_CONTAINER" || die "Der VPN-Server läuft nicht (cubiq-vpn status, cubiq-vpn restart)."
  compose exec -T "$SERVICE" node server.mjs admin-key </dev/null
  printf 'Adresse des Verzeichnisses: https://%s\n' "$(env_get "$ENV_FILE" VPN_HOST)"
}

cmd_uninstall() {
  local mode host volumes volume
  if [ "$INTERACTIVE" != 1 ]; then die "„uninstall“ fragt nach – bitte in einem Terminal ausführen."; fi
  take_lock
  mode=$(current_mode)
  host=$(env_get "$ENV_FILE" VPN_HOST)
  warn "Cubiq VPN wird von diesem Server entfernt: Container, Update-Timer, der Befehl cubiq-vpn und der Code in $SRC."
  note "Docker, Firewall-Regeln und alle anderen Dienste bleiben, wie sie sind."
  if ! confirm "Wirklich entfernen?" n; then
    note "Abgebrochen – nichts wurde verändert."
    return 0
  fi
  remove_timer
  if command -v docker >/dev/null 2>&1; then
    if [ -f "$ENV_FILE" ] && [ -f "$SRC/server/docker-compose.yml" ]; then
      run_quiet compose down --remove-orphans || true
    fi
    docker rm -f "$VPN_CONTAINER" "$CADDY_CONTAINER" >/dev/null 2>&1 || true
    if [ "$mode" = tunnel ] && [ -n "$host" ]; then tunnel_unroute "$host"; fi
    docker image rm "$PROJECT-$SERVICE" >/dev/null 2>&1 || true
  fi
  if [ -L "$LINK" ]; then rm -f "$LINK"; fi
  rm -f "$OVERRIDE" "$STATE_FILE" "$UPDATE_LOG"
  case "$SRC" in */CubiqBrowser) rm -rf -- "$SRC" ;; esac
  say "Cubiq VPN wurde entfernt."

  volumes=$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT" 2>/dev/null || true)
  if confirm "Auch die Daten endgültig löschen (Zugangsschlüssel, Zertifikate, Einstellungen)? Nicht umkehrbar" n; then
    while IFS= read -r volume; do
      if [ -z "$volume" ]; then continue; fi
      docker volume rm "$volume" >/dev/null 2>&1 || warn "Das Volume $volume ließ sich nicht löschen."
    done <<<"$volumes"
    rm -f "$ENV_FILE" "$TOKEN_FILE"
    say "Die Daten wurden gelöscht."
  else
    note "Die Daten bleiben erhalten: $ENV_FILE und die Docker-Volumes $(printf '%s' "$volumes" | tr '\n' ' ')"
    note "Eine neue Einrichtung übernimmt sie (die Zugangsschlüssel gelten dann weiter)."
  fi
  if ufw_active; then note "Die ufw-Freigaben für 80/443 bleiben; entfernen z. B. mit: ufw delete allow 443/tcp"; fi
  rm -f "$LOCK_FILE"
  rmdir "$BASE" 2>/dev/null || true
}

usage() {
  cat <<'TEXT'
Cubiq VPN – Server einrichten und betreiben (als root)

  sudo bash install.sh                 einrichten bzw. aktualisieren
  sudo cubiq-vpn status                Zustand anzeigen
  sudo cubiq-vpn update                Code holen, bei Änderungen neu bauen
  sudo cubiq-vpn restart               Container neu starten
  sudo cubiq-vpn logs [cubiq-vpn|caddy]
  sudo cubiq-vpn token add <Name> | token list | token remove <Name>
  sudo cubiq-vpn public on | off | status   für alle Cubiq Browser öffnen bzw. schließen
  sudo cubiq-vpn admin-key             Verwaltungsschlüssel fürs Server-Verzeichnis neu anlegen
  sudo cubiq-vpn reconfigure           Adresse/Domain neu festlegen
  sudo cubiq-vpn uninstall             entfernen (fragt nach)

Ohne Terminal gelten CUBIQ_VPN_DOMAIN, CUBIQ_VPN_EMAIL, CUBIQ_VPN_LOCATION, CUBIQ_VPN_NAME,
CUBIQ_VPN_TOKEN_NAME, CUBIQ_VPN_PUBLIC (weitere in server/.env.example) bzw. die Vorgaben.
TEXT
}

main() {
  local cmd=${1:-setup} stored
  case "$cmd" in
    help | -h | --help)
      usage
      return 0
      ;;
  esac
  [ "$(id -u)" -eq 0 ] || die "Bitte als root starten: sudo bash install.sh $*"
  mkdir -p "$BASE"
  TMP=$(mktemp -d)
  trap 'rm -rf "$TMP"' EXIT
  detect_tty
  if [ -n "$SELF" ] && [ -f "$SELF" ]; then SELF_SUM=$(sha256sum <"$SELF"); fi
  stored=$(env_get "$ENV_FILE" TUNNEL_NETWORK)
  TUNNEL_NETWORK=${stored:-$TUNNEL_NETWORK}
  stored=$(env_get "$ENV_FILE" CUBIQ_BRANCH)
  BRANCH=${CUBIQ_BRANCH:-${stored:-main}}
  [[ $BRANCH =~ ^[A-Za-z0-9._][A-Za-z0-9._/-]*$ ]] || die "„$BRANCH“ ist kein gültiger Zweigname."

  case "$cmd" in
    setup | install) cmd_setup ;;
    reconfigure)
      RECONFIGURE=1
      cmd_setup
      ;;
    update) cmd_update ;;
    status) cmd_status ;;
    restart)
      require_installed
      take_lock
      # Neu anlegen statt nur neu starten: So gelten auch geänderte Einstellungen aus cubiq-vpn.env.
      write_override
      compose up -d --force-recreate </dev/null
      ;;
    logs)
      require_installed
      shift
      compose logs --tail 200 -f "$@"
      ;;
    token)
      shift
      cmd_token "$@"
      ;;
    public)
      shift
      cmd_public "$@"
      ;;
    admin-key) cmd_admin_key ;;
    uninstall) cmd_uninstall ;;
    *) die "Unbekannter Befehl: $cmd (status | update | restart | logs | token … | public … | admin-key | reconfigure | uninstall | help)" ;;
  esac
}

# Erst hier, am Ende der Datei, beginnt die Arbeit – so läuft nie ein halb übertragenes Skript los.
main "$@"
