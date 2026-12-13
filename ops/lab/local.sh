#!/usr/bin/env bash
# Disposable laptop rehearsal. No SSH, no Kubernetes, no external database.
set -euo pipefail
umask 077
cd "$(git rev-parse --show-toplevel)"
root=$PWD
[[ -z $(git status --porcelain --untracked-files=no) ]] || { echo "Commit or stash tracked changes first."; exit 1; }
for tool in git docker node npm openssl curl tar; do
  command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }
done
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 && $(uname -sm) == 'Linux x86_64' ]] ||
  { echo 'Use Linux x86_64 and Node 24.' >&2; exit 1; }
docker info >/dev/null
[[ $(docker context inspect --format '{{.Endpoints.docker.Host}}') == unix://* && -z ${DOCKER_HOST:-} ]] ||
  { echo 'A local Docker socket is required.' >&2; exit 1; }
node --input-type=module <<'JS'
import net from "node:net";
for (const port of [3000,5432]) {
  const probe = net.createServer();
  probe.listen(port,"127.0.0.1",()=>probe.close());
}
JS
work=$(mktemp -d)
server="" db=""
cleanup() {
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; fi
  if [[ -n "$db" ]]; then docker rm -f "$db" >/dev/null || true; fi
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
unset DATABASE_URL DATABASE_URL_UNPOOLED BLOB_READ_WRITE_TOKEN RESEND_API_KEY VERCEL_OIDC_TOKEN AI_GATEWAY_API_KEY
git clone --quiet --no-local . "$work/src"
(cd "$work/src" && bash ops/lab/build.sh)
mkdir "$work/app"
tar -xzf "$work/src/praca-lab.tgz" -C "$work/app"
cd "$work/app"
export POSTGRES_PASSWORD=$(openssl rand -hex 24)
db=$(docker run -d --rm --tmpfs /var/lib/postgresql/data:rw,size=512m \
  -p 127.0.0.1:5432:5432 -e POSTGRES_PASSWORD -e POSTGRES_DB=praca_lab -e POSTGRES_USER=lab postgres:16-bookworm)
url="postgresql://lab:$POSTGRES_PASSWORD@127.0.0.1:5432/praca_lab"
unset POSTGRES_PASSWORD
for i in {1..40}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U lab -d praca_lab >/dev/null; then break; fi
  sleep 1
done
docker exec "$db" pg_isready -h 127.0.0.1 -U lab -d praca_lab
run() {
  env -i PATH="$PATH" HOME="$work" NEXT_TELEMETRY_DISABLED=1 DATABASE_URL="$url" "$@"
}
run node scripts/migrate.mjs
run node scripts/migrate.mjs
lia=$(openssl rand -hex 16)
rui=$(openssl rand -hex 16)
run LIA_LAB="$lia" RUI_LAB="$rui" node ops/lab/seed.mjs
env -i PATH="$PATH" HOME="$work" NEXT_TELEMETRY_DISABLED=1 DATABASE_URL="$url" \
  node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000 &
server=$!
curl --noproxy '*' --retry 6 --retry-connrefused -fsS http://127.0.0.1:3000/mural -o /dev/null
kill -0 "$server"
run LIA_LAB="$lia" RUI_LAB="$rui" node ops/lab/check.mjs
if [[ ${1:-} == --check-only ]]; then
  cp "$work/src/scripts/import-sqlite.mjs" scripts/
  mkdir -p tests lib
  cp "$work/src/tests/"{inventory,chat-scheduler}.test.mjs tests/
  cp "$work/src/lib/chat-scheduler.ts" lib/
  node --test tests/inventory.test.mjs tests/chat-scheduler.test.mjs
  node --input-type=module <<'JS'
import {DatabaseSync} from "node:sqlite";
const db = new DatabaseSync("sample.sqlite");
db.exec("CREATE TABLE posts(id INTEGER, legacy TEXT); INSERT INTO posts VALUES(1,'sample');");
db.close();
JS
  rc=0
  run node scripts/import-sqlite.mjs sample.sqlite --inventory || rc=$?
  [[ $rc == 2 ]] || { echo "Expected schema drift"; exit 1; }
  if run node scripts/import-sqlite.mjs sample.sqlite --clear-existing --apply > guard.log 2>&1; then
    echo 'Unexpected import'; exit 1
  fi
  grep -q 'Schema mismatch' guard.log
  run LIA_LAB="$lia" RUI_LAB="$rui" node ops/lab/check.mjs
  cp "$work/src/praca-lab.tgz" "$root/praca-lab.tgz"
  exit 0
fi
printf 'Local only. Do not share these temporary passwords.\nlia_lab %s\nrui_lab %s\nhttp://localhost:3000/entrar?modo=login\nCtrl+C removes the session and its data.\n' "$lia" "$rui"
wait "$server"
