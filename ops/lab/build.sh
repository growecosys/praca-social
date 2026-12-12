#!/usr/bin/env bash
set -euo pipefail
# Run in a clean Linux x86_64 checkout. Never bundle a local .env or server credentials.
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]]
[[ $(uname -sm) == 'Linux x86_64' ]]
dest=$PWD/praca-lab.tgz
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git archive HEAD | tar -x -C "$work"
cd "$work"
if find . -name '.env*' ! -name '.env.example' | grep .; then exit 1; fi
export NEXT_TELEMETRY_DISABLED=1
unset DATABASE_URL DATABASE_URL_UNPOOLED BLOB_READ_WRITE_TOKEN RESEND_API_KEY
# Keep these settings local to this script. Preserve registry, proxy and TLS configuration.
npm_lab() {
  local log="$work/npm-lab.log" rc
  if npm "$@" --prefer-offline --maxsockets=5 --fetch-retries=3 \
    --fetch-retry-mintimeout=5000 --fetch-retry-maxtimeout=30000 \
    --no-audit --no-fund 2>&1 | tee "$log"; then
    return 0
  else
    rc=$?
  fi
  if ! grep -Eq 'ETIMEDOUT|ECONNRESET|EAI_AGAIN|ERR_SOCKET_TIMEOUT' "$log"; then
    return "$rc"
  fi
  echo "Falha de rede em npm $1. Nova tentativa em 10 s com duas conexões por servidor e cache local." >&2
  sleep 10
  if npm "$@" --prefer-offline --maxsockets=2 --fetch-retries=2 \
    --fetch-retry-mintimeout=5000 --fetch-retry-maxtimeout=30000 \
    --no-audit --no-fund; then
    return 0
  else
    rc=$?
    echo "npm $1 falhou novamente. Confira a rede com npm ping. Preserve o cache do npm." >&2
    return "$rc"
  fi
}
echo "Instalando dependências do laboratório…"
npm_lab ci
echo "Compilando a Praça…"
npm run build
echo "Preparando dependências de execução em diretório limpo…"
# Install from the same lockfile without pruning the build tree or dropping native optional packages.
runtime=$(mktemp -d "$work/runtime.XXXXXXXX")
cp package.json package-lock.json "$runtime/"
(
  cd "$runtime"
  npm_lab ci --omit=dev --ignore-scripts
  test -f node_modules/next/dist/bin/next
  test -f node_modules/pg/package.json
)
# Use plain JS config without TypeScript. Keep the headers from next.config.ts.
node --input-type=module <<'JS'
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
fs.writeFileSync('next.config.mjs',stripTypeScriptTypes(fs.readFileSync('next.config.ts','utf8')));
JS
rm -rf .next/cache
tar -czf "$dest" .next public next.config.mjs package.json scripts/migrate.mjs drizzle ops/lab/seed.mjs ops/lab/check.mjs -C "$runtime" node_modules
