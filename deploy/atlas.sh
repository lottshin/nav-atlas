#!/bin/sh
# Run beside compose.yaml. Keep this folder (including .state/) between versions.
set -eu
umask 077
cd "$(dirname "$0")"
die() { echo "$*" >&2; exit 1; }
compose() {
  if docker compose version >/dev/null 2>&1; then
    docker compose -f compose.yaml "$@"
  else
    docker-compose -f compose.yaml "$@"
  fi
}
op=${1:-help}
case "$op" in
  help|-h|--help)
    cat <<'HELP'
Run from the deployment directory (Linux amd64):
  sh atlas.sh install https://your.domain [image]
  sh atlas.sh offline IMAGE [https://your.domain]   # URL on first install
  sh atlas.sh status
  sh atlas.sh update [image]                       # defaults to GHCR latest
  sh atlas.sh rollback                             # image only, keeps live data
HELP
    exit 0 ;;
  install|update|offline|rollback|status) ;;
  *) die "Unknown action. Run sh atlas.sh help" ;;
esac
[ -f compose.yaml ] || die "Keep compose.yaml next to atlas.sh"
command -v docker >/dev/null || die "Docker is required"
compose version >/dev/null 2>&1 || die "Install Docker Compose v2"
docker info >/dev/null 2>&1 || die "Cannot access Docker. Check daemon and account permissions."
if [ "$op" = status ]; then
  [ -s production.env ] || die "No installation found here."
  compose ps -a nav-atlas
  exit 0
fi
command -v tar >/dev/null || die "Install tar before updating"
local_only=no
if [ "$op" = offline ] && [ ! -e production.env ]; then
  # Offline setup accepts the same external URL as an online install.
  [ -n "${3:-}" ] || die "First offline install: sh atlas.sh offline IMAGE https://your.domain"
  set -- install "$3" "$2"
  op=install
  local_only=yes
fi
mkdir -p .state
mkdir .state/lock 2>/dev/null || die "Another deployment is running (.state/lock)"
trap 'rmdir .state/lock' EXIT
unset NAV_IMAGE
if [ "$op" = install ]; then
  [ ! -e production.env ] || die "Already configured. Use update."
  command -v openssl >/dev/null || die "OpenSSL is required to generate new credentials"
  case "${2:-}" in
    http://*|https://*) origin=${2%/} ;;
    *) die "Specify the external HTTP(S) origin" ;;
  esac
  [ "$(printf '%s' "$origin" | wc -l)" -eq 0 ] || die "Invalid origin"
  printf '%s\n' "$origin" | grep -Eq '^https?://[A-Za-z0-9.-]+(:[0-9]+)?$' || die "Invalid origin"
  password=$(openssl rand -hex 18)
  secret=$(openssl rand -hex 32)
  printf '%s\n' NAV_STORAGE_MODE=file ADMIN_USERNAME=admin "ADMIN_PASSWORD=$password" \
    "AUTH_SECRET=$secret" "NEXTAUTH_URL=$origin" > production.env
  echo "Credentials saved in production.env. Sign in at /admin."
fi
[ -s production.env ] || die "Missing production.env"
grep -qx 'NAV_STORAGE_MODE=file' production.env || die "This helper is for file mode only."
active=$(compose ps -aq nav-atlas)
previous=
if [ -n "$active" ]; then
  [ "$op" != install ] || die "Project already exists"
  owner=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$active")
  [ "$owner" -ef . ] || die "This container belongs to another Compose directory: $owner"
  previous=$(docker inspect -f '{{.Image}}' "$active")
  [ "$(docker inspect -f '{{.State.Running}}' "$active")" = true ] || die "Inspect the stopped container first."
fi
default_image=ghcr.io/lottshin/nav-atlas:latest
case "$op" in
  install) image=${3:-$default_image} ;;
  update) image=${2:-$default_image} ;;
  offline) image=${2:?Supply an image already imported with docker load} ;;
  rollback)
    [ -n "$previous" ] && [ -s .state/previous ] || die "No previous image saved"
    image=$(cat .state/previous) ;;
esac
case "$image" in -*|'') die 'Invalid image' ;; esac
case "$op" in
  install|update)
    if [ "$local_only" = no ] && ! docker pull "$image"; then
      die "Pull failed. Existing data and credentials are intact. Retry with sh atlas.sh update $image or import the release archive with docker load."
    fi ;;
esac
next=$(docker image inspect -f '{{.Id}}' "$image")
[ "$previous" != "$next" ] || { echo "Already on $next"; exit 0; }

# Keep both IDs reachable even if a registry tag such as latest moves.
pin() {
  tag="nav-atlas-local:sha-${1#sha256:}"
  docker image tag "$1" "$tag"
  echo "$tag"
}
candidate=$(pin "$next")
start() {
  NAV_IMAGE="$1" compose up -d --pull never --wait --wait-timeout 90 nav-atlas
}
remember() {
  # Keep bare Compose commands on the same pinned image.
  if [ -e .env ]; then
    awk '!/^NAV_IMAGE=/' .env > .state/settings.tmp
  else
    : > .state/settings.tmp
  fi
  printf 'NAV_IMAGE=%s\n' "$1" >> .state/settings.tmp
  mv .state/settings.tmp .env
}
if [ -n "$previous" ]; then
  old=$(pin "$previous")
  compose stop nav-atlas
  if ! docker cp "$active:/app/data/." - > .state/backup.tmp ||
     ! tar -tf .state/backup.tmp >/dev/null ||
     ! mv .state/backup.tmp .state/previous-data.tar; then
    docker start "$active"
    die "Backup failed; restarted the previous container."
  fi
fi
if start "$candidate"; then
  remember "$candidate"
  if [ -n "$previous" ]; then echo "$old" > .state/previous; fi
  echo "Running $next"
  if [ "$op" = install ]; then
    echo "Proxy $origin to $(compose port nav-atlas 3000). Sign in at $origin/admin as admin."
  fi
else
  if [ -n "$previous" ]; then
    echo "Startup failed; restoring previous image." >&2
    start "$old" || die "Rollback failed. Check compose logs."
    remember "$old"
  fi
  die "Deployment failed. See compose logs."
fi
