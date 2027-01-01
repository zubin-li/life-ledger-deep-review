# Contributing

Thanks for helping improve Life Ledger.

## Where to start

- Choose a scoped task from [`good first issue`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or [`help wanted`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
- Use [Discussions](https://github.com/zubin-li/life-ledger-deep-review/discussions) for questions, early ideas, design feedback, and architecture tradeoffs.
- Use an Issue when the problem and desired outcome are concrete enough to track.
- Comment before starting a large change so contributors do not duplicate work.

Code is not the only useful contribution. Product feedback, UX, privacy review, accessibility, localization, documentation, and cross-browser testing are all welcome.

Before submitting layout, theme, or interaction changes, run through the [Accessibility & Cross-Browser Smoke-Check Guide](docs/accessibility-and-browser-checks.md).

## Before opening a change

1. Search existing issues and discussions.
2. Keep privacy and local-first behavior intact.
3. Avoid adding trackers, hosted dependencies, or mandatory accounts.
4. Keep English, Chinese, and German interface strings aligned.
5. Document every user-facing feature in all three README files in the same change; keep small fixes out of the homepage changelog unless they materially affect usage.
6. Never put real journal text, calendar details, email addresses, access tokens, or personal photos in an Issue, Discussion, test fixture, or screenshot.
7. If a visible feature changes, refresh the fictional English, Chinese, and German desktop/mobile screenshots and the corresponding product-showcase sections.

## Local workflow

```bash
npm install
npm run dev
npm test
```

Create a focused branch, add tests where practical, and open a pull request describing the user problem and the behavior before and after the change.

## Pull request flow (no chat message needed)

The maintainer works through an AI agent. One rule (proposed by @fangxiao-dev): **anything you post here is
meant to be seen, and it gets a reply.** Form does not matter: issue, discussion, or a ready pull request
(drafts are skipped). Keep work in progress in your fork. Say in the body what you need: an opinion, a decision,
or just letting us know. There is no need to message anyone. Response times (proposed by @fangxiao-dev):
pull requests within about 30 minutes; issues and discussions in one daily batch, by 18:00 CET;
anything that mentions `@zubin-li` or carries `needs-owner` within about 30 minutes, wherever it is posted.

- Technical questions are settled in that automated reply. Only product or design decisions go to the maintainer himself.
- `@zubin-li` (or `needs-owner`) in any later comment, review comment or discussion reply works the same way.

- Open the pull request; there is no need to message the maintainer. Keep work in progress as a draft — drafts are not reviewed.
- Once all checks have finished on a new head commit, an automated read-only review is posted as a comment (one model family; two for changes to `public/`, data/sync/backup, auth, dependencies or CI). Fix must-fix items by pushing to the same pull request; it is reviewed again automatically.
- When the review passes and every check is green, the maintainer approves that exact commit and it is merged. A new push after that restarts the review.
- Need a product or design decision? Mention `@zubin-li` (or write `needs-owner`) in a pull request, issue, discussion or review comment, with the options stated. Mentions are picked up across the whole repository within about 30 minutes and reach the maintainer directly.
- Changes under `public/` go live as soon as they merge; say what users will see.

## Where documentation lives

The layout below is what the repository already does; it is written down so a new document has
an obvious home instead of landing wherever the author looked first.

- **Repository root** — files GitHub and packaging tools expect (`README`, `CONTRIBUTING`,
  `SECURITY`, `CODE_OF_CONDUCT`, `SUPPORT`, `PRIVACY`, `THIRD_PARTY_NOTICES`, `CHANGELOG`),
  plus the two cross-cutting authorities: `AGENTS.md` (entry point for agents and new
  contributors) and `PLATFORMS.md` (what is shared across Web, macOS and Android).
- **`docs/` in capitals** — long-lived documents that describe how things must be, and change
  only when a decision changes: `DESIGN.md`, `ROADMAP.md`, `GUIDE.md`, `SHOWCASE.md`.
- **`docs/` in lowercase-with-hyphens** — runbooks and how-to guides tied to a task or a
  platform, expected to track reality: `self-hosting.md`, `cloudflare-access.md`,
  `backup-and-restore.md`, `macos-desktop.md`, `deploy-with-codex.md`.
- **`.zh-CN` / `.de-DE` suffix** — translations sit beside the English file with the same stem.
- **`docs/images/`** — screenshots and figures, never beside a document.

Two rules follow from this:

1. If a statement would become false because someone edited code, it belongs in a lowercase
   runbook, not in a capitalised document and not in a code comment.
2. A new capitalised document must be reachable from `AGENTS.md`, otherwise agents never read
   it. `scripts/docs-refs.mjs` enforces this for the documents listed in it.

## License of contributions

Life Ledger is released under the [Functional Source License 1.1, MIT Future License](LICENSE) (FSL-1.1-MIT). Versions up to and including v2.3.8 remain MIT.

By submitting a contribution (code, documentation, design or any other material) you confirm that you have the right to submit it. You also agree that it is licensed to the project maintainer, Zubin Li, under the MIT License. This lets the maintainer distribute it under the project's license, including any future change of license, without asking each contributor again. You keep the copyright in your contribution.

## Commit messages

Keep each commit focused on one logical change. Use a concise Conventional Commit-style subject followed by a body that records the result, important behavior, and verification:

```text
feat(calendar): link Today workspace to the selected date

- Synchronize mood, habits, schedule, and reflection with the chosen day
- Keep future habit and mood controls read-only
- Refresh calendar context after date changes

Tests: 59 passed
```

Use `feat`, `fix`, `refactor`, `style`, `docs`, `test`, or `chore` as appropriate. A small visual adjustment does not need an artificially separate release, but its commit must still explain what changed.

## Release checklist

For every stable release:

1. Move completed entries from `Unreleased` into a dated version in `CHANGELOG.md`.
2. Update the package version, PWA cache name, and asset query versions together.
3. Update user-facing feature documentation in English, Simplified Chinese, and German.
4. Verify that the multilingual product screenshots still show the current visible feature set.
5. Add `.github/releases/vX.Y.Z.md` with a readable summary, upgrade notes, privacy considerations, and rollback information.
6. Run the complete test suite before tagging.
7. Push the annotated tag and verify the GitHub Release, CI, GitHub Pages, and production deployment.

## Design principles

- Calm before crowded.
- Useful summaries before decorative metrics.
- Data ownership before platform lock-in.
- Progressive disclosure before long explanatory copy.
- Keyboard, mobile, light mode, and dark mode are first-class experiences.
