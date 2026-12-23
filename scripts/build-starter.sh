#!/usr/bin/env bash
# Scaffold one framework as a single-app native project and build its Dockerfile.
#   scripts/build-starter.sh <techId> [work-dir]
# Exits non-zero if scaffolding or `docker build` fails, or, with LAZYSTACK_START=1, if the built
# container doesn't answer HTTP requests. Used by the weekly "build every starter" workflow and
# for local verification. Expects `npm run build:cli` to have run.
set -euo pipefail

tech="${1:?usage: build-starter.sh <techId> [work-dir]}"
root="$(cd "$(dirname "$0")/.." && pwd)"
work="${2:-$(mktemp -d)}"
mkdir -p "$work/out"

meta="$(node "$root/bin/lazystack.js" list --json | node -e '
  const id = process.argv[1]; let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
    const t = JSON.parse(s).frameworks.find(f => f.id === id)
    if (!t) { console.error(`unknown tech ${id}`); process.exit(2) }
    console.log([t.role, t.defaultPort || 8080, t.hostOnly].join(" "))
  })' "$tech")"
read -r role port hostOnly <<<"$meta"
if [ "$hostOnly" = "true" ]; then
  echo "skip $tech: host-only (no Docker image)"
  exit 0
fi

runMode=docker
cat > "$work/app.json" <<JSON
{
  "projectName": "build-$tech",
  "parentDir": "$work/out",
  "apps": [{ "id": "a1", "folderName": "app", "role": "$role", "techId": "$tech", "port": $port, "runMode": "$runMode", "routePrefix": "/" }],
  "databases": [],
  "proxy": { "type": "none", "httpPort": 0 },
  "useUnifiedWorkspace": false
}
JSON

node "$root/bin/lazystack.js" scaffold --config "$work/app.json" --out "$work/out" --skip-port-check >/dev/null
app="$(dirname "$(find "$work/out/build-$tech" -name Dockerfile -not -path '*/node_modules/*' | head -1)")"
if [ -z "$app" ] || [ ! -f "$app/Dockerfile" ]; then
  echo "FAIL $tech: no Dockerfile generated"
  exit 1
fi

echo "build $tech ($app)"
# LAZYSTACK_BUILDER selects a buildx builder (e.g. one configured with a Docker Hub mirror).
log="$work/build.log"
# LAZYSTACK_NO_LOAD=1 only checks that the image builds (no image is kept), for sweeps on small disks.
if [ -n "${LAZYSTACK_BUILDER:-}" ]; then
  if [ -n "${LAZYSTACK_NO_LOAD:-}" ]; then out=(--output type=cacheonly); else out=(--load); fi
  build=(docker buildx build --builder "$LAZYSTACK_BUILDER" "${out[@]}")
else
  build=(docker build)
fi
# A build can pass and the app still crash when it starts, so run it the way Compose does (with its
# generated .env) and wait for an answer below 500.
id=''
trap '[ -z "$id" ] || docker rm -f "$id" >/dev/null 2>&1 || true' EXIT
start_and_request() {
  local address status=000 deadline=$((SECONDS + ${LAZYSTACK_START_TIMEOUT:-120}))
  id="$(docker run -d --env-file "$app/.env" -p "127.0.0.1::$port" "lazystack-starter-$tech")"
  while [ "$SECONDS" -lt "$deadline" ]; do
    address="$(docker port "$id" "$port" 2>/dev/null | head -n 1)" || true
    [ -n "$address" ] || break
    status="$(curl -s -m 10 -o /dev/null -w '%{http_code}' "http://$address/")" || true
    if [ "$status" -ge 100 ] && [ "$status" -lt 500 ]; then
      echo "started $tech: GET / answered $status"
      return
    fi
    sleep 1
  done
  echo "FAIL $tech: the image builds, but GET / on port $port answered $status; last lines of its log:"
  docker logs "$id" 2>&1 | tail -n 40
  exit 1
}

# Registries rate-limit or drop busy CI runners. Only those failures are worth another try.
network='status code:? 429|429 Too Many Requests|toomanyrequests|Could not transfer artifact|TLS handshake timeout|i/o timeout|ECONNRESET|ETIMEDOUT|EAI_AGAIN|Temporary failure in name resolution|Connection reset by peer'
for attempt in 1 2 3; do
  if "${build[@]}" --progress=plain -t "lazystack-starter-$tech" "$app" >"$log" 2>&1; then
    if [ -n "${LAZYSTACK_START:-}" ] && [ "$port" -gt 0 ]; then start_and_request; fi
    echo "OK $tech"
    exit 0
  fi
  if [ "$attempt" = 3 ] || ! grep -qE "$network" "$log"; then break; fi
  echo "retry $tech: a download failed (attempt $attempt of 3)"
  sleep "$((attempt * ${LAZYSTACK_RETRY_WAIT:-60}))"
done
echo "FAIL $tech: docker build failed; last lines of $log:"
tail -n 40 "$log"
exit 1
