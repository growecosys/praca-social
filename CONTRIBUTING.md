# Contributing to Praça

Start with one observable problem. Link an issue or an anonymized signal and identify the affected user, route and expected result. Check [parity](docs/auditoria-paridade.md) before porting a feature. A missing path may already have an equivalent elsewhere.

## From proposal to review

1. State the smallest change and a condition that would disprove its value. Identify an owner and an independent reviewer. Record any budget or compensation agreement before work starts.
2. Use a short branch from the agreed integration commit. Keep unrelated refactors separate. Use fictional fixtures and never commit database exports, credentials, chat transcripts or private screenshots.
3. Reproduce the issue in the [local lab](ops/lab/README.md). Record the failing case and the passing case after the change. For UI changes include keyboard and mobile checks. For privacy changes test a denied action and an authorized action.
4. Open a draft PR with scope, test evidence, gaps, rollback and data impact. For schema changes include mappings, restore evidence and reconciliation totals. A second reviewer should verify permissions, migrations and wallet changes before merge.
5. Link the reviewed commit to the original signal. Distinguish coded, tested, deployed and confirmed by users. Credit design, translation, testing, documentation and review alongside code. Record contributors by consent. A merged PR alone does not create a payment, token or ownership entitlement.

## PR outline

- Problem and affected journey
- Change and exclusions
- Reproduction and evidence
- Data, privacy and rollback
- Outstanding decisions, owner and reviewer

Deployment, migration, spending and invitations to external testers require their own decisions. Keep production data outside the rehearsal.
