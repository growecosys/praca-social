# Praça local lab

The current rehearsal runs entirely on your workstation. The VPS is reserved for separate experiments. The historical K3s installer is disabled.

## Start

Use a clean Linux x86_64 checkout with Node 24, npm, Git, Bash, OpenSSL, curl, tar and a working local Docker Engine. Ports 3000 and 5432 must be free. Docker must use its local Unix socket. The build downloads dependencies and fonts and the database uses the postgres:16-bookworm image. Allow disk space for a fresh checkout, Next.js build and package.

```bash
git switch review/praca-consolidacao-01
git pull --ff-only
bash ops/lab/local.sh
```

The script uses the committed code. It starts a temporary PostgreSQL instance bound to IPv4 loopback, migrates twice, seeds two synthetic accounts, starts Next.js with a restricted environment and runs the smoke test. It does not require a VPS, Neon, Blob or Resend. No email, external AI or upload workflows are part of this test.

1. Open http://localhost:3000/entrar?modo=login in two separate browser profiles. Use the temporary credentials displayed by the terminal. Keep them private.
2. Sign in with lia_lab and rui_lab. Open Horta do bairro from the Mural and exchange a fictional message. Go back to the Mural and reopen the conversation.
3. Check the layout at 360 and 1280 pixels. Check keyboard navigation, the login return path, retry on interruption and both language settings.
4. Sign out. Confirm the recent private conversation no longer appears. Report paths and expected versus actual behavior without personal data.
5. Ctrl+C closes the session and removes the test database and temporary app files. A forced shutdown may leave the disposable Docker container running. Check docker ps before starting again.

## CI

`bash ops/lab/local.sh --check-only` also runs scheduler and schema tests, attempts an incompatible import against the disposable database, verifies rejection, then repeats the chat test. It exits after writing praca-lab.tgz. Treat this archive as a build artifact. Never commit it. The GitHub workflow uploads it for three days.

The integration test covers synthetic identities only. Production data parity, external integrations, human usability and capacity are separate gates. See [migration](../../docs/vercel-migration.md) and [contribution guidelines](../../CONTRIBUTING.md).
