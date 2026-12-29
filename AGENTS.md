# Platforms

- Web, macOS and Android share one `main` and one data core; read `PLATFORMS.md` before cross-platform or platform-specific design work.
- New documents follow the layout in `CONTRIBUTING.md` ("Where documentation lives"): capitalised files under `docs/` are long-lived authorities and must be reachable from here; lowercase-with-hyphens files are runbooks.
- `docs/DESIGN.md` is the design-system authority (visual rules, placement, "one home per concept"); read it before any UI or layout change, and keep new screens consistent with it.

# Front-end architecture

- The old generated single-file app bundle and its legacy feature folder are gone (removed 2026-12-24). The code is split into `core/` (data core: model, store, sync, backup, ledger/habit/review logic; bundled into `public/core.js` as the global `LifeLedgerCore`) and `ui/` (React components and modules, bundled from `ui/bootstrap.jsx` into `public/ui/index.js`). Edit the sources in `core/` and `ui/`, never the bundles under `public/`; run `npm run build:ui` to regenerate them (CI's `bundles` job and the packaging scripts refuse stale bundles).
- `scripts/build-ui.mjs` defines the compile-time flag `__LL_OFFLINE__` (`true` for the Android build, `false` elsewhere); it only covers the UI layer (calendar API, Mac updater, service worker are compiled out). The data layer and page shell are made offline by other means: `scripts/android-prepare.mjs` string-replaces `CLOUD_API` in `public/core.js`, removes two `<script>` tags from `index.html`, and deletes files (`REMOVE_FILES`). Start there when touching offline behavior.
- Data has one owner: `core/` (load, sync merge, save/cloud). Everything else changes data through `LifeLedgerData.update(data => …)` (`updateData` in `ui/data-store.js`), which saves, queues sync and refreshes mounted views.
- New features are React components in `ui/` (see `ui/store.js`, `ui/week.jsx`); the remaining classic page scripts in `public/*.js` may only shrink and reach the UI through `window.LifeLedgerPage` (`ui/page-api.js`). `tests/legacy-boundaries.test.mjs` ratchets this (counts may only go down; lower a budget when you clean code up).

# Repository release discipline

- Keep each commit focused on one logical change. Do not create extra commits only to make the history look busier.
- Every commit must have a concise Conventional Commit-style subject and a meaningful body covering the result, relevant behavior or risk, and tests performed.
- Record completed work under `Unreleased` in `CHANGELOG.md`. Small layout changes belong in the changelog only when they materially affect use.
- New user-facing features must be documented consistently in `README.md`, `README.zh-CN.md`, and `README.de-DE.md`.
- When a visible feature changes, update the fictional English, Simplified Chinese, and German desktop/mobile screenshots and the matching `docs/SHOWCASE*` pages in the same change. Product images must never contain real personal data.
- Public GitHub text is English: commit messages, PR and issue titles and bodies, review comments, security advisories, tag messages and docs without a language suffix. Other languages live in their own files (`README.zh-CN.md`, `*.de-DE.md`). Release notes (`.github/releases/vX.Y.Z.md`, also the Mac update sheet) are English first, then `---`, `**中文**` and the Chinese text; the sheet shows the part in the menu language. `tests/release-notes-language.test.mjs` checks the release notes.
- Before a stable release, align the package version, lockfile, PWA cache and asset versions, changelog version, and `.github/releases/vX.Y.Z.md`.
- A release is complete only after tests pass and the tag, GitHub Release, GitHub Pages, and production deployment have been verified.

# Deployment-agent routing

- When a user asks to deploy or upgrade this repository, follow the language-matched runbook: `docs/deploy-with-codex.md`, `docs/deploy-with-codex.zh-CN.md`, or `docs/deploy-with-codex.de-DE.md`.
- Treat the complete Cloudflare edition as Worker + D1 + Workers AI + Access + private R2 photos, with read-only Google Calendar as an explicit opt-in. Existing cloud resources and personal data must be reused and preserved.
- Provision or bind D1 and R2 before the first full deployment. Never remove `PHOTOS` merely to make deployment pass, and never duplicate an existing database, bucket, Worker, Pages project, or OAuth client.
- Only account-owner actions may pause the workflow: login, persistent authorization, R2 billing acceptance, Google security consent, or destructive data changes. Everything else should proceed through evidence-based acceptance checks.

# Money / ledger requirements

- Before any Money/ledger change, and again after any context compaction, read `.hermes/context/OWNER_NEEDS.md` (the owner's verbatim needs, real goal and current status). The owner's words outrank every summary, plan or UNDERSTANDING file; give it to any delegated worker.
- That file is in the owner's working copy only and is not distributed with the repository. Outside contributors cannot read it, so treat the Money entries in `docs/ROADMAP.md` and the open issues for the area as the best available substitute, and expect the owner to correct you from the file itself. See #94.

# Web Today requirements

- Before any Web Today change, read `.hermes/requirements/REQUIREMENTS.md` in the owner's single working copy of this repository (the single requirements ledger, every row cites the user's words). New user feedback is added there first; every delivery reports the whole table, not only the latest item.
- Same caveat as above: that ledger is local to the owner's working copy. Contributors should rely on `docs/DESIGN.md` (Today surface rules) and the open issues, and should not assume the table has been reproduced anywhere public. See #94.

# Testing without disturbing the owner

- Tests run silently. Use headless browsers (Playwright WebKit for the Mac app's engine), GitHub Actions, or an isolated app copy with its own bundle id (`*.updatertest`, `*.preview`) and its own data folder.
- Never open visible windows, take keyboard focus or input-method state, or launch, quit, replace or reconfigure the owner's installed `Life Ledger.app` while testing. Installing or updating the owner's app happens only when they ask, and then the owner opens it.
- Native AppKit/WebKit probes must not create on-screen or key windows; prefer Playwright WebKit with the Mac shell injected (`desktop/mac/shell.js` + `shell.css`) for Mac-only UI checks.
- Every feature change ships for BOTH web and the Mac app as equals (owner rule 2026-11-16): acceptance must include the Mac-shell browser tests and `npm run desktop:check` passing, Mac-specific interactions (shortcuts, month nav, traffic lights, sheet behavior) verified against the new UI, and performance/smoothness on the Mac WebKit shell considered — never web-only validation. A release is complete only when the `v*` tag pipeline has published the Mac bundles and the `mac-updates` feed serves the new version.

# Git safety

- Commit and push every completed local change to the current feature branch immediately; work must never exist only on this machine. Never commit to or push `main`, merge, rebase, force-push, rewrite history, tag or release without explicit user authorization.

# Keep it simple (owner rule 2026-11-18)

- One working copy only: the owner's existing checkout of this repository. Use short-lived branches there; do not create extra clones or worktrees.
- One agent session works on this repo at a time. Check `gh pr list` first; if another change is open, finish or hand it over before starting a new one.
- Small text, data, or style changes: edit, run `npm test`, open one PR, merge when CI is green. No multi-model reviews, review panels, or extra watchdog scripts for them.
