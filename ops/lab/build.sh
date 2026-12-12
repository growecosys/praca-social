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
npm ci --no-audit --no-fund
npm run build
npm prune --omit=dev --ignore-scripts --no-fund --no-audit
# Use plain JS config after pruning TypeScript. Keep the headers from next.config.ts.
node --input-type=module <<'JS'
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
fs.writeFileSync('next.config.mjs',stripTypeScriptTypes(fs.readFileSync('next.config.ts','utf8')));
JS
rm -rf .next/cache
tar -czf "$dest" .next node_modules public next.config.mjs package.json scripts/migrate.mjs drizzle ops/lab/seed.mjs ops/lab/check.mjs
