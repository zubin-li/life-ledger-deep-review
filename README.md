<div align="center">
  <img src="public/assets/app-icon-192.png" width="96" height="96" alt="Life Ledger icon" />
  <h1>Life Ledger · Deep Review</h1>
  <p><strong>Understand your past. Shape your future.</strong></p>
  <p><em>A personal reflection system that helps you understand your past, not just plan your future.</em></p>

  <p>
    <strong><a href="README.md">English</a></strong> ·
    <strong><a href="README.zh-CN.md">简体中文</a></strong> ·
    <strong><a href="README.de-DE.md">Deutsch</a></strong>
  </p>

  <p>
    <a href="https://zubin-li.github.io/life-ledger-deep-review/?mode=local&amp;lang=en">
      <img src="https://img.shields.io/badge/Use_now-Local_only-1f6f54?style=for-the-badge" alt="Use Life Ledger now in local-only mode" />
    </a>
    <a href="https://github.com/zubin-li/life-ledger-deep-review/releases/latest">
      <img src="https://img.shields.io/badge/Download-macOS_Apple_Silicon-1d1d1f?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="Download the Apple Silicon macOS app" />
    </a>
    <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/zubin-li/life-ledger-deep-review">
      <img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare" />
    </a>
  </p>
</div>

<p align="center">
  <strong>Deploy or update with a coding agent:</strong>
  <a href="docs/deploy-with-codex.md">English</a> ·
  <a href="docs/deploy-with-codex.zh-CN.md">简体中文</a> ·
  <a href="docs/deploy-with-codex.de-DE.md">Deutsch</a>
</p>

<p align="center">
  <img src="docs/images/demo-preview/en-desktop/en-08-ledger-v21.png" width="100%" alt="Life Ledger 2.1 Money: month overview, categories, and quick entry" />
</p>

<p align="center">
  <strong>Speak for three minutes. Turn your calendar, habits, mood, and memories into a private reflection.</strong><br />
  <sub>Use it immediately in one browser, or self-host it for private cross-device sync.</sub>
</p>

<table>
  <tr>
    <td width="33%"><strong>Capture effortlessly</strong><br />Check habits, import calendar context, or turn a short voice note into an editable reflection.</td>
    <td width="33%"><strong>See the whole story</strong><br />Move from one day to weekly direction and monthly patterns without losing the human context.</td>
    <td width="33%"><strong>Keep ownership</strong><br />Stay local, self-host your sync, and export a complete portable history whenever you choose.</td>
  </tr>
</table>

<p align="center">
  <a href="https://zubin-li.github.io/life-ledger-deep-review/?mode=local&amp;lang=en"><strong>Try the private demo</strong></a> ·
  <a href="https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22"><strong>Help build the next release</strong></a> ·
  <a href="https://github.com/zubin-li/life-ledger-deep-review/discussions"><strong>Join the discussion</strong></a>
</p>

## Why Life Ledger

Most productivity tools focus on what you should do next.

Life Ledger focuses on what you have already experienced.

It provides a simple place to record your daily habits, mood, priorities, and weekly reflections—allowing small everyday moments to gradually become a meaningful history of your personal growth.

The goal is not to quantify life.

It is to understand it more clearly.

Over time, your own data becomes something far more valuable than isolated notes or completed tasks. It becomes a record of how you think, grow, struggle, and improve.

Life Ledger is designed around a simple principle:

> **Your data belongs to you. Your history belongs to you.**

Deploy it to your own Cloudflare account, keep everything local, or export your data whenever you want.

There is no hosted platform, no advertising, and no central database.

## Deep Review

Deep Review is the methodology behind Life Ledger.

Instead of collecting more information, it encourages a habit of reflection.

Small daily records become weekly reviews. Weekly reviews become monthly understanding. Months eventually become a personal history that helps you see your own growth instead of forgetting it.

The purpose is not productivity.

The purpose is perspective.

## AI-assisted Reflection

Life Ledger records your journey. AI helps you understand it.

In a self-hosted Cloudflare deployment, **Quick record** turns a short spoken check-in into a clear, editable daily reflection. Live input feedback helps catch a quiet microphone, while the transcription uses your current habits, focus topics, and goals as private vocabulary context. Cloudflare Workers AI removes verbal clutter, conservatively corrects likely recognition errors, and reorganizes only what you said. You review the draft before it is appended to today's journal.

No separate AI API key is needed. The recording is processed transiently and is never stored in Life Ledger, D1, synchronization data, or backups. Only the draft you explicitly save becomes part of your history.

AI is not here to replace reflection. It is here to make reflection more meaningful.

> **Deployment note:** AI voice reflection is intentionally available only in the self-hosted Cloudflare edition. The local-only and CloudBase editions remain fully usable without AI.

## Highlights

- Daily habits with adjustable targets and effective dates
- Read-only daily calendar, mood, journal, and event notes; **Daily** timeline mode shows a consecutive **reflection streak** when journal notes or mood reasons land on back-to-back days, and (when Money + mood data allow) a **30-day mood vs spending** chip linking to the mood scatter in **Review**; an empty feed uses hairline art with **Write today's reflection** (month filter miss shows a quiet search-empty strip); **Calendar** mode on an empty month uses the same CTA, and the sidebar entry list adds a filter-miss quiet card
- **Today cross-insights (demo showcase):** **Daily foundations** can show a rolling **30-day** average spend on high- vs low-habit-completion days with a link to the habit-vs-spend scatter in **Review**; **Mood** shows better- vs lower-mood day averages with a link to the mood-vs-spend scatter (same data family as Review scatters)
- AI-assisted voice-to-journal reflection with editable review before saving
- Weekly goals, checklist behavior, outputs, and archived notes; empty weekly goals and blank weekly reflection show hairline art with **Add your first weekly goal** / **Start weekly reflection** CTAs (long-term tab: **Add a long-term goal**); on the **current week** only, the page header can show the same rolling **30-day habit vs spending** chip as Today (links to the habit scatter in **Review**); **Week — Insights** includes a fifth **week spending** tile (Mon–today, opens Money) with a same-days-last-week comparison hint; the **focus time** tile captions journal/event days vs the same span last week; the **completion rate** tile captions habit completion in percentage points vs the same span last week
- Monthly review with habit comparisons and line/bar charts; empty habit scores, metrics, inspector table, and blank monthly reflection use hairline art with CTAs to **Add habits**, **Check in on Today**, or **Start writing**; **Money** summary spending stat includes a same-days-last-month comparison hint; tap **Spending**, **Income**, or **Net** (or **Open Money**) to open **Money** on the same review month; when the month has spending but scatter charts need more logged days, a quiet empty card shows three tappable pills (**Log mood** / **Complete habits** / **Log spending**) plus **Log on Today**
- **Bookkeeping (Money):** **Today → Spending today** — tap the amount for a **quick-entry sheet** (note + inferred category chip, recent lines, link to full stats); the **Money** page focuses monthly totals, quick entry, income/spending breakdowns, fixed costs, subscriptions, and a slim transaction list (**day groups FLIP** when you expand another day); **sidebar page changes** use the **View Transitions API** where supported (directional cross-fade, reduced-motion fallback); categories **inferred from the note** (zh/en/de keywords, learning from corrections) and **grouped** (food, home, health & insurance, leisure, finance) with one picker and a category manager; nav order Today → Week → Horizon → Timeline → **Money** → Review → Habits (**⌘5** on Mac); **M** focuses quick entry — `state.ledger` with backup/cloud sync
- Money keeps a compact 12-month income/spending chart; choose a month to update the page. Spending and income breakdowns share a flip card, with income categories and top payers; refunds and reimbursements reduce spending and appear only as a footnote on the income face. Empty accounts stay out of the account chips. Fixed costs use compact rows and subscriptions use tiles; each confirmed item or candidate can move between groups, with the preference saved in the synced ledger. Review holds the 12-month/all-time analysis, selected-month category amounts vs monthly averages and differences, and daily spending with labelled axes and an explained fixed-cost switch.
- Fixed costs and subscriptions show actual charges for the selected month, configured amounts only when different, and actual/monthly-estimate totals. Missing credit-card statement months are named with an import button; repayments count as spending until statements arrive. Tap the merchant icon in entry details or a fixed/subscription row to choose a brand, category glyph or initials, or restore the default. Choices apply across that merchant and survive refresh and backup/import (schema 4).
- Choose one, several, or all accounts above Money; the choice stays on this device and scopes month totals, categories, history and entries. Transfers within the selection are hidden; money crossing its boundary appears as in/out. With an imported credit-card account, repayments are transfers and purchases count once. Confirmed owner names persist across imports. Transaction details show the automatic category reason; a manual edit clears it.
- After a monthly statement import, **To review** follows the selected accounts and shows Monday–Sunday weeks from the latest two months containing entries; older rows sit under one collapsed **Earlier · N** row and do not inflate the badge. Choose a category (including Other) to clear a row and remember its merchant; one explicit action applies it to matching queued rows of the same sign. Income is split into **Fixed income** and **Other income**, both included in the total. Each historical credit is fixed when similar credits (±10%) from the same payer and currency occur in two other months within two months before or after it. **Settings → Fixed income & subscriptions** lists sources active in the latest four statement months plus your additions, with switches, merchant selection and remove/dismiss. Bank subscription choices stay in settings, separate by currency and amount, and never create posting templates; existing manual templates keep their posting flow.
- Money shows bundled brand logos and recognises more statement aliases. Incoming owner payments marked as living expenses are other income, including older automatically classified transfers. Shopping, groceries and dining are excluded from subscription suggestions. Edit entry → Display name saves a merchant name for past and future entries; clear it to restore automatic naming.
- **Optional AI tidy (web and Mac):** Money → Settings accepts your own DeepSeek key (off until saved), with Test connection, Forget key and Tidy names. Only deduplicated, redacted merchant/payee and note text goes to DeepSeek servers in China, in batches of at most 200; amounts, dates, account numbers, IBANs and known holder names stay out. The key stays only in this device’s localStorage, outside the ledger, sync and backup/export. To review → Suggest with AI previews short names and category suggestions; choose rows and Apply selected, with one Undo. Original notes stay visible in Edit entry. Name tidying over all merchants never changes categories; no background requests. Custom category labels stay local and remain selectable in the preview.
- Validated JSON backup and guided restore, including earlier export formats
- English, Simplified Chinese, and German interfaces
- Light, dark, and system appearance
- Installable PWA with offline app shell
- Optional Apple Silicon macOS app with local and connected-cloud modes
- Optional Cloudflare Access + D1 cross-device synchronization
- Optional read-only Google Calendar context from up to two accounts
- Mood-colored calendar days and an optional completion heatmap
- Private photo memories with JPEG/PNG/WebP/HEIC/HEIF support, a chronological timeline, and portable monthly `.llmedia` backups (private R2 in the Cloudflare edition, on-device in the local web edition and the Mac app)
- Compact long-term items in the desktop sidebar
- Optional Tencent CloudBase sync for mainland China
- Responsive Apple-inspired interface for desktop and mobile

<details open>
<summary><strong>What's new in Life Ledger 2.0</strong></summary>

- **Today becomes a card workspace.** Weather with an hourly curve, mood, daily foundations, habit heatmap, focus, recent rhythm, month, photo wall and day calendar are cards you can add, remove, drag and resize in **Edit cards**. The layout is saved; first visit shows a dismissible hint above **Edit cards** with a shortcut to the widget library. Tapping **Done** after editing plays a brief success pulse on the bar and **Edit cards** button.
- **Every page redesigned.** Week (review, completed work, goals), Horizon (long-term phases side by side), Timeline (daily/weekly/monthly, photos, calendar — any day opens for editing), monthly Review and Habit settings share one design family with matching motion.
- **A local edition that starts blank.** The local-only web app, the Mac app and the Android app open empty: no sample data is ever mixed into your records. A device that still holds the old fictional sample drops it on the next start. Used the local edition before the sample? Your earlier records are kept in a backup in that browser — **Settings → Restore earlier records** brings them back.
- **Language switching is complete.** Interface, dialogs, accessibility labels and the sample data follow English, Simplified Chinese and German instantly.
- **Settings in one place.** Appearance (light/dark/system) and font live in Settings; Apple system fonts by default.
- **Cloud edition unchanged underneath.** Same Cloudflare Access, D1 sync, photos and read-only Google Calendar; no migration needed.

Need the previous version? Tag `v1.3.0` stays available — see [Roll back to 1.3](.github/releases/v2.0.0.md#roll-back-to-13).

[Read the complete 2.0 release notes →](https://github.com/zubin-li/life-ledger-deep-review/releases/tag/v2.0.0)

</details>

## Product tour

<table>
  <tr>
    <td width="50%"><img src="docs/images/demo-preview/en-desktop/en-02-week-v6.png" alt="Week: review, completed work and goals" /></td>
    <td width="50%"><img src="docs/images/demo-preview/en-desktop/en-03-horizon-v6.png" alt="Horizon: long-term phases side by side" /></td>
  </tr>
  <tr>
    <td><strong>Weekly direction</strong><br />Write the week's review beside what actually got done, with goals as a calm checklist.</td>
    <td><strong>Long-term horizon</strong><br />Phases sit side by side, each with its plans and steps, so the direction stays visible.</td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/demo-preview/en-desktop/en-07-timeline-v6.png" width="78%" alt="Private Timeline with mood, reflection and photos" />
</p>
<p align="center"><strong>A private memory line.</strong> Read days, weeks and months downward; any day opens for editing, photos stay footnotes.</p>

<p align="center">
  <img src="docs/images/demo-preview/en-desktop/en-08-ledger-v21.png" width="78%" alt="Money: month overview, categories and quick entry" />
</p>
<p align="center"><strong>Bookkeeping built in.</strong> Quick entry, multi-bank CSV import (plus Amex XLSX), budgets, and spending woven into Today and monthly Review. Confirm an account per file, review overlapping exports and paired transfers, then import or undo the entire batch at once.</p>

<p align="center">
  <img src="docs/images/demo-preview/en-mobile/en-01-today-v6.png" width="22%" alt="Today cards on mobile" />
  <img src="docs/images/demo-preview/en-mobile/en-08-ledger-v21.png" width="22%" alt="Money on mobile" />
  <img src="docs/images/demo-preview/en-mobile/en-07-timeline-v6.png" width="22%" alt="Timeline on mobile" />
  <img src="docs/images/demo-preview/en-mobile/en-04-monthly-review-v6.png" width="22%" alt="Monthly review on mobile" />
</p>

<p align="center"><strong>Responsive by design.</strong> Cards reflow to one column, the bottom bar carries navigation, and edit mode works with touch.</p>

<p align="center"><a href="docs/SHOWCASE.md"><strong>Explore the complete desktop and mobile product showcase →</strong></a></p>

<sub>The screenshots use a fictional three-month sample workspace — no real personal data.</sub>

## Choose how to use it

| Path | Best for | Domain required | Starting cost |
|---|---|---:|---:|
| Local-only PWA | One device, no setup | No | Free |
| Complete Cloudflare edition | International self-hosting with sync, AI voice, photos, and optional Calendar | No | $0 within included allowances; payment method required for R2 |
| Tencent CloudBase | Mainland China access and private sync | No for personal evaluation | Free environment |
| macOS desktop MVP (Tauri) | Native Mac app shell with local/cloud choice | No | Local build |

### 1. Use now — no setup

Open **[Life Ledger — Local only](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=en)** in a current browser. No account, download, terminal, Node.js, or cloud setup is required.

It opens blank. If you used the local edition before 2.0, your earlier records were not deleted: they are kept in a backup in that browser, and **Settings → Restore earlier records** puts them back.

Your records save automatically in that browser on that device. On a phone, use the browser menu to choose **Add to Home Screen** or **Install app** for a full-screen PWA that also keeps its app shell available offline.

Before changing device, browser, or browser profile, open **Backup & restore**, export **All history**, move the JSON file privately, and restore it on the new device. A shared URL does not synchronize two devices; use Cloudflare or CloudBase below when you need live cross-device sync. See [Backup and restore](docs/backup-and-restore.md).

#### Desktop offline preview

The GitHub ZIP remains available for source access and desktop preview: choose **Code → Download ZIP**, unzip it, then open `OPEN-LIFE-LEDGER.html`. Direct-file mode intentionally disables PWA installation, Service Worker caching, and cloud sync. It is not the recommended long-term storage path on iPhone or Android.

For a more consistent browser origin without installing project dependencies, start a small local server from the repository folder:

```bash
python3 -m http.server 4173 --directory public
```

Then open `http://localhost:4173`.

### 2. Developer mode

```bash
git clone https://github.com/zubin-li/life-ledger-deep-review.git
cd life-ledger-deep-review
npm install
npm run dev
```

Open the local URL shown by Wrangler. The first start applies the D1 schema locally. This mode is intended for changing the Worker API or testing D1 integration.

### 3. Create your own copy

Use GitHub's **Use this template** button. Your new repository has an independent history and can be customized without sharing data with this project.

### 4. Deploy with Cloudflare

Select **Deploy to Cloudflare** above. Cloudflare will copy the public repository and guide you through provisioning or binding the Worker, D1 database, and private R2 photo bucket used by the complete edition before it applies migrations and deploys the app. Existing resources should be reused. The first R2 setup enables a pay-as-you-go subscription: checkout currently starts at $0 and normal personal use is expected to stay within the included allowances, but overages are billable. The app's storage and operation safeguards are not a Cloudflare account-level spending cap.

After deployment, enable Cloudflare Access:

1. Open **Workers & Pages** in Cloudflare.
2. Select the new `life-ledger-deep-review` Worker.
3. Open **Settings → Domains & Routes**.
4. Next to the `workers.dev` route, select **Enable Cloudflare Access**.
5. Allow only your email address or trusted household members.
6. Copy the Access application's **Application Audience (AUD) Tag**.
7. In the Worker's **Settings → Variables and Secrets**, add `TEAM_DOMAIN` as `https://<your-team>.cloudflareaccess.com` and `POLICY_AUD` as the copied AUD tag.
8. Open the app and authenticate once. Cloud sync will then use the verified Access identity.

The same deployment automatically includes the Workers AI binding used by **Quick record**. The app limits one account to three recordings and 20 recorded minutes per UTC day, with a maximum of 10 minutes per recording, to keep personal use predictable. Cloudflare allowances and pricing can change; review the provider dashboard before broad multi-user use.

The complete Cloudflare edition keeps compressed photo memories in a private R2 bucket and can optionally connect to Google Calendar in read-only mode. Google Calendar requires your own Google OAuth web client and four Cloudflare secrets; no Google credential is bundled with the repository. Setup steps, the R2 billing boundary, and the exact privacy boundary are documented in [Self-hosting](docs/self-hosting.md).

See [Self-hosting](docs/self-hosting.md) and [Cloudflare Access setup](docs/cloudflare-access.md) for the complete walkthrough. If a coding agent will perform the setup or upgrade, copy the [one-pass Codex deployment prompt](docs/deploy-with-codex.md); it inventories and reuses existing resources, pauses at the R2 billing decision, and verifies every service before reporting success.

### 5. Deploy with Tencent CloudBase in mainland China

CloudBase is the recommended mainland-China path. It uses Tencent-hosted static files, email OTP authentication, and a creator-only document collection in **your own** CloudBase environment.

### 6. Life Ledger for Mac 3.1

Download `Life-Ledger-3.1.0-mac-arm64.zip` from the **[Mac 3.1.0 release](https://github.com/zubin-li/life-ledger-deep-review/releases/tag/mac-v3.1.0)** (Apple Silicon), unzip it and move **Life Ledger** to Applications. The app is not notarised: the first time, open **System Settings → Privacy & Security → Open Anyway**.

- **Local on this Mac**: no account, no setup; records stay on this Mac.
- **Connected cloud**: your own deployment (option 4 above), signed in with an email code. Records, photos, your name and profile photo are the same on the Mac, in the browser and on your phone.

Change mode any time in **Settings → Data → Switch to sync mode / Switch to local mode** (also in the browser editions). Five-minute guide: [Mac online edition](docs/macos-cloud.md). Build notes: [docs/macos-desktop.md](docs/macos-desktop.md).

**Keyboard:** the menu bar **View** menu includes **Money** (**⌘5**) and **Insights** (**⌘8**); from any page press **M** to open **Money** and focus quick entry (same as the web local edition).

Personal evaluation can use the assigned `*.tcloudbaseapp.com` address, so no domain purchase or ICP filing is required to get started. The current Free environment does not support pay-as-you-go billing. It includes 3,000 resource points per month and must be renewed manually every six months; policies can change, so always review the linked official pricing page.

The repository includes:

- the maintained CloudBase CLI configuration in `cloudbaserc.json`;
- a CloudBase Web SDK v3 synchronization adapter;
- a Git-deployment build (`npm run build:cloudbase`);
- a one-command local deployment (`npm run deploy:cloudbase`).

There are three one-time safety settings in the deployer's console: create a Free document-database environment, enable email OTP, and create `life_ledger_states` with **Only the creator can read and write** permission. These cannot safely be performed by browser code because that would expose administrator credentials.

Read the complete [Tencent CloudBase deployment guide](docs/cloudbase-china.md) or the detailed [Chinese guide](docs/cloudbase-china.zh-CN.md).

## Insights import

The **Insights** page is part of the cloud workspace only. The local page and the Mac app's local window do not show it. It holds weekly cards produced by any external tool (for example a script that reads your saved screenshots or notes). Import a JSON file from the page's **Import** button; it syncs like the rest of your data. Each card can be marked *Agree*, *Doubt* or *Acted*; re-importing the same week replaces its cards but keeps your marks. Up to three cards with `"top": true` appear in the Week page's Weekly Insights section.

```json
{"format": "life-ledger-insights", "version": 1, "week": "2026-W46",
 "items": [{"id": "w46-01", "title": "…", "core": "…", "category": "Career", "credibility": "Research-backed", "top": true,
   "quote": "…", "review": {"verdict": "部分成立", "flaws": ["孤例外推"], "generalisation": "…", "boundary": "…"},
   "fact_check": {"status": "verified", "note": "…", "url": "https://…"}}]}
```

Only `id` and `title` are required. Each item may carry `"images": [{"name": "…", "data": "data:image/jpeg;base64,…"}]`; images are stored with your photo-wall media (cloud edition: your private storage; local and Mac: this device), and files over 1 MB are shrunk to a few hundred KB on import. The Insights page groups cards by week (newest first, with dates); a switch shows them without weeks.

## Data ownership

```text
Browser / installed PWA
   ├── localStorage     immediate local persistence
   ├── JSON backup     validated export + guided restore
   └── optional authenticated sync
            ├── Cloudflare Worker → your D1 database
            └── CloudBase Web SDK → your document collection
```

Cloud synchronization is optional. A local-only installation has separate data per device and browser profile; clearing site data can remove it, so keep dated complete backups. Cloudflare validates an Access JWT before writing to D1; CloudBase uses an authenticated session plus creator-only collection permissions. Journal content is not application-layer end-to-end encrypted, so the owner of either cloud account can inspect their own database. Read [PRIVACY.md](PRIVACY.md) before storing sensitive information.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Apply local migrations and start Wrangler development mode |
| `npm test` | Run syntax, privacy-marker, structure, and Worker tests (no Playwright) |
| `npm run test:browser` | Playwright WebKit/Chromium checks for Money, Today, and review UI |
| `npm run check` | Run fast repository checks |
| `npm run build:cloudbase` | Build a CloudBase artifact using `TCB_ENV_ID` and `TCB_ACCESS_KEY` |
| `npm run deploy:cloudbase` | Build and deploy to Tencent CloudBase Static Hosting |
| `npm run db:migrations:apply` | Apply D1 migrations to the configured remote database |
| `npm run deploy` | Migrate and deploy to Cloudflare |

The development and deployment commands require Node.js 20 or newer. Direct local use does not require Node.js.

## Project structure

```text
public/       browser application, PWA shell, sync adapters, and visual assets
src/          Cloudflare Worker API and static-asset routing
migrations/   D1 database schema
scripts/      validation and CloudBase build/deploy helpers
tests/        dependency-light Worker tests
docs/         self-hosting and data guides
.github/      CI and issue templates
```

## Cost expectations

Life Ledger is designed for one person or a small household. Both cloud paths run inside the deployer's own account. A normal personal tracker is expected to remain within the providers' free allowances, but limits and prices can change.

For mainland China, CloudBase currently offers one Free environment with 3,000 resource points per month. It cannot enable pay-as-you-go billing and requires manual renewal every six months. The assigned domain is documented for development/testing; a public production site requires a custom domain and a qualifying ICP setup. See the [cost and domain decision table](docs/cloudbase-china.md#what-it-costs).

## Roadmap

- [Print-ready weekly and monthly PDF reports](https://github.com/zubin-li/life-ledger-deep-review/issues/2)
- [Privacy-preserving AI-assisted reflection](https://github.com/zubin-li/life-ledger-deep-review/issues/3) and [editable period drafts](https://github.com/zubin-li/life-ledger-deep-review/issues/4)
- [A sustainable cross-platform app path](https://github.com/zubin-li/life-ledger-deep-review/issues/1)
- Safer conflict handling, long-history scaling, accessibility coverage, and community-contributed translations

See the [product roadmap](docs/ROADMAP.md) for priorities, privacy guardrails, and explicit non-goals. Roadmap items describe direction rather than a promised release date.

## Contributing

Life Ledger is looking for contributors who care about local-first software, thoughtful AI, cross-platform UX, data visualization, accessibility, and multilingual design.

- Pick a scoped task from [`help wanted`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
- Start with [`good first issue`](https://github.com/zubin-li/life-ledger-deep-review/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) if this is your first contribution.
- Use [Discussions](https://github.com/zubin-li/life-ledger-deep-review/discussions) for open-ended product ideas and Issues for scoped work.

Please read [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and the [changelog](CHANGELOG.md). Never attach private journal exports to public issues.

## License

Life Ledger is released under the [MIT License](LICENSE). Adapted Lucide paths are documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
