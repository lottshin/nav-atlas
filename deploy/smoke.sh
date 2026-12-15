#!/bin/sh
# Test a local image using a private, disposable Compose project.
set -eu
cd "$(dirname "$0")"
testdir=$(mktemp -d)
cp atlas.sh compose.yaml "$testdir"
cd "$testdir"
export COMPOSE_PROJECT_NAME="navtest-$$" NAV_PORT=0
dc() {
  if docker compose version >/dev/null 2>&1; then docker compose "$@"; else docker-compose "$@"; fi
}
cleanup() {
  dc down --volumes
  rm -rf "$testdir"
}
trap cleanup EXIT
sh atlas.sh offline "$1" https://nav.example.org
check() {
  url="http://$(dc port nav-atlas 3000)"
  curl -fsS "$url/" | grep -F '众所周知' >/dev/null
  curl -fsS "$url/sitemap.xml" | grep -F 'https://nav.example.org/' >/dev/null
  curl -fsS "$url/robots.txt" | grep -F 'https://nav.example.org/sitemap.xml' >/dev/null
  dc exec -T nav-atlas test -s /app/data/navigation-store.json
  dc exec -T nav-atlas fc-match -f '%{family}' 'Noto Sans CJK SC' | grep -F 'Noto Sans CJK SC'
}
check
dc exec -T nav-atlas touch /app/data/qa-marker
if [ -n "${2:-}" ]; then
  sh atlas.sh offline "$2"
  check
  test -s .state/previous-data.tar
  sh atlas.sh rollback
  check
  if [ -n "${3:-}" ]; then
    if sh atlas.sh offline "$3"; then
      echo 'The deliberately unhealthy image was accepted' >&2
      exit 1
    fi
    check
    test "$(docker inspect -f '{{.Image}}' "$(dc ps -q nav-atlas)")" = "$(docker image inspect -f '{{.Id}}' "$1")"
  fi
else
  dc up -d --force-recreate --pull never --wait --wait-timeout 90
fi
dc exec -T nav-atlas test -f /app/data/qa-marker
