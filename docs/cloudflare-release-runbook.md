# Cloudflare Worker release and rollback runbook

**English** · [简体中文](cloudflare-release-runbook.zh-CN.md)

This runbook describes the **canonical Cloudflare edition** topology and the guarded release flow introduced in package `2.0.6`. Local tests and dry-runs do **not** prove production identity, Access policy, binding parity, or migration state on your account.

## Canonical topology (unchanged resource names)

| Piece | Location / name |
| --- | --- |
| Worker entry | `src/index.js` |
| Static assets | `public/` (Workers Assets binding `ASSETS`) |
| D1 | binding `DB`, database `life-ledger-deep-review-db` |
| R2 photos | binding `PHOTOS`, bucket `life-ledger-deep-review-photos` |
| Workers AI | binding `AI` |
| Migrations | `migrations/` (latest additive revision **0006** adds `states.revision` for CAS sync protocol **2**) |
| Config | `wrangler.jsonc` |

Do **not** deploy the GitHub Pages / local-only static host as the connected cloud service. Production is always this Worker + Assets deployment behind Cloudflare Access.

## Release order

1. **Backup / inventory** — export personal backups; note current Worker URL and deployment id.
2. **Local gates** — `npm ci`, `npm test`, `npx wrangler deploy --dry-run`.
3. **Preflight manifest** — `npm run deploy:preflight` (local dry-run plus read-only remote inventory: deployments list, pending D1 migrations). Manifests land in `.life-ledger-deployments/` (git-ignored).
4. **Inspect pending migrations** — confirm only additive migrations remain (especially `0006_state_revision.sql`).
5. **Deploy with confirmation** — `npm run deploy:cloudflare -- --confirm` applies pending remote migrations, then `wrangler deploy --strict --keep-vars` with `BUILD_SHA` and a release message. A failed preflight or migration blocks deploy.
6. **Authenticated version check** — `npm run deploy:verify -- --url https://<your-worker-origin>` (optional service-token headers via `CF_ACCESS_CLIENT_ID` / `CF_ACCESS_CLIENT_SECRET`). Expect JSON from `GET /api/version` with `readiness.ready: true`, schema revision **6**, backup schema **3**, sync protocol **2**, and all binding flags true. HTML login pages are failures.
7. **Functional smoke** — `/deployment-mode.js`, authenticated `/api/state`, photos, voice, calendar (if enabled), PWA shell.

### Why `--keep-vars`

Dashboard-managed Worker variables and secrets (`TEAM_DOMAIN`, `POLICY_AUD`, Google Calendar OAuth values, etc.) must survive CLI deploys. `--keep-vars` merges code without wiping those values.

## Rollback boundary

- **Application code**: print a rollback command from a preflight manifest — `npm run deploy:rollback-command -- --manifest .life-ledger-deployments/manifest-....json` — then execute the printed `wrangler rollback <previous-version-id> --name life-ledger-deep-review` yourself.
- **Database**: migration **0006** is additive (`states.revision` column). Rolling Worker code back does **not** remove that column and must not run destructive SQL. Older code should tolerate the extra column.

## Parity checks (live only)

| Check | How |
| --- | --- |
| D1 schema | `/api/version` → `readiness.d1.revisionColumnReady` |
| R2 / AI bindings | `/api/version` binding booleans |
| Access | `/api/version` with a valid Access session or service token; unauthenticated calls must not return release metadata |
| CAS protocol | Client sends `baseRevision` on PUT; server returns `409 STATE_CONFLICT` when stale |

## Cloudflare Pages edition: release gate

Some owners run the Pages edition: `public/` plus Pages Functions that are copies of `src/` modules (`functions/_*.js`) behind thin wrappers in `functions/api/`. Before every `wrangler pages deploy`, run the gate on the exact folder being uploaded:

```bash
npm run pages:check -- <upload-dir>
```

It blocks the release when a server route of `src/index.js` has no Pages Function, a `functions/_*.js` copy differs from its `src/` module, a route handler runs its own code instead of a repo copy, an import points outside the upload, or `sw.js` carries another version. Routes that are deliberately Worker-only are listed with a reason in `WORKER_ONLY` inside the script. Replaying the 2.3.1 and 2.3.2 uploads blocks both (their voice handler never received `src/voice.js` fixes); 2.3.3 passes.

## npm scripts

| Script | Purpose |
| --- | --- |
| `deploy:preflight` | Local gates + read-only inventory manifest |
| `deploy:cloudflare -- --confirm` | Guarded migrate + strict deploy |
| `deploy:verify -- --url …` | Post-deploy `/api/version` check |
| `deploy:rollback-command -- --manifest …` | Print rollback command only |
| `deploy` | Same entry as `deploy:cloudflare` (requires `--confirm`) |
| `pages:check -- <dir>` | Pages edition: block an upload whose functions are missing or stale |

Legacy one-liner `npm run db:migrations:apply && wrangler deploy` is replaced by the release tool; use explicit phases above.

Storage compatibility gate: `rollback-command` refuses to print a command by default. D1 `state_parts` references and the `gz1:` envelope require a reader that understands both. Before attesting `--storage-compatible`, identify the target source/version, verify both readers, and keep a complete, verified portable backup. An arbitrary old deployment is not a recovery plan. Do not remove parts, overwrite live rows, or perform a speculative data migration. The flag only acknowledges an independently verified target; it neither checks remote data nor converts it. If compatibility is unknown, stop and use a forward fix with the current storage reader.
