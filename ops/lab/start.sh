#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(git rev-parse --show-toplevel)"
repo=growecosys/praca-social
ref=$(git rev-parse HEAD)
target=br
k() { ssh -T "$target" "k3s kubectl -n praca-lab $*"; }
if [[ ${1:-} == tunnel ]]; then
  exec ssh -T -o ExitOnForwardFailure=yes -L 127.0.0.1:3000:127.0.0.1:17361 "$target" 'k3s kubectl -n praca-lab port-forward --address=127.0.0.1 pod/ensaio 17361:3000'
fi
[[ -z $(git status --porcelain --untracked-files=no) ]] || { echo 'Use uma cópia sem mudanças locais.'; exit 1; }
for tool in ssh openssl tar; do command -v "$tool" >/dev/null; done
ssh -T "$target" 'set -e
  test "$(uname -m)" = x86_64
  systemctl is-active --quiet k3s
  k3s kubectl wait node --all --for=condition=Ready --timeout=20s
  test -z "$(k3s kubectl get namespace praca-lab --ignore-not-found -o name)"
  awk "/^MemAvailable:/{ok=\$2>=2097152}END{exit !ok}" /proc/meminfo
  test "$(df -Pk /var/lib | tail -1 | tr -s " " | cut -d" " -f4)" -ge 5242880' ||
  { echo 'Confira SSH br, x86_64, K3s, namespace livre, 2 GiB de RAM disponíveis e 5 GiB de disco.'; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
run=""
if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
  run=$(gh run list -R "$repo" --commit "$ref" --status success --json databaseId,workflowName --jq '.[] | select(.workflowName=="Praça isolated lab") | .databaseId' | head -1) || run=""
fi
if [[ -n $run ]] && gh run download "$run" -R "$repo" -n praca-lab -D "$work"; then
  echo 'Pacote do commit validado pelo GitHub Actions.'
else
  echo 'Sem pacote válido no GitHub. Compilando localmente com Node 24 em Linux x86_64.'
  if [[ $(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || true) == 24 && $(uname -sm) == 'Linux x86_64' ]]; then
    git clone --quiet --no-local . "$work/src"
    (cd "$work/src"; git checkout --quiet --detach "$ref"; bash ops/lab/build.sh)
    mv "$work/src/praca-lab.tgz" "$work/"
  elif command -v docker >/dev/null; then
    git clone --quiet --no-local . "$work/src"
    docker run --rm --platform linux/amd64 --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$work/src:/src" -w /src node:24-bookworm bash ops/lab/build.sh
    mv "$work/src/praca-lab.tgz" "$work/"
  else
    echo 'É necessário Node.js 24 com npm ou Docker no computador local.'; exit 1
  fi
fi
tar -tzf "$work/praca-lab.tgz" > "$work/files"
for file in .next/BUILD_ID ops/lab/seed.mjs ops/lab/check.mjs node_modules/next/dist/bin/next; do grep -Fxq "$file" "$work/files"; done
pg=$(openssl rand -hex 24)
lia=$(openssl rand -hex 16)
rui=$(openssl rand -hex 16)
ssh -T "$target" 'k3s kubectl create namespace praca-lab'
printf 'pg=%s\nlia=%s\nrui=%s\n' "$pg" "$lia" "$rui" |
  k create secret generic acesso --from-env-file=/dev/stdin
unset pg
k create -f - < ops/lab/pod.yaml
k wait --for=condition=Ready pod/ensaio --timeout=240s
k exec -i ensaio -c web -- tar -xzf - -C /work < "$work/praca-lab.tgz"
k exec ensaio -c web -- touch /work/.unpacked
ready=false
for i in $(seq 1 30); do
  if k exec ensaio -c web -- node -e "'fetch(\"http://127.0.0.1:3000/mural\",{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))'"; then
    ready=true; break
  fi
  sleep 2
done
$ready || { echo 'Mural indisponível. Consulte os logs do pod ensaio.'; exit 1; }
if ! k exec ensaio -c web -- node ops/lab/check.mjs; then
  echo 'Falha nos testes de conta ou conversa. Não use esta sessão para demonstração.' >&2
  exit 1
fi
printf '\nSomente contas fictícias. Não compartilhe a saída.\nlia_lab  %s\nrui_lab  %s\nhttp://127.0.0.1:3000/entrar?modo=login\n' "$lia" "$rui"
unset lia rui
rm -rf "$work"
trap - EXIT
exec bash ops/lab/start.sh tunnel
