# Life Ledger · Setup & reference

[← Back to README](../README.md) · [Take the tour](SHOWCASE.md) · [Privacy](../PRIVACY.md)

## Choose how to use it

| Path | Best for | Domain required | Starting cost |
|---|---|---:|---:|
| Local-only PWA | One device, no setup | No | Free |
| Complete Cloudflare edition | International self-hosting with sync, AI voice, photos, and optional Calendar | No | $0 within included allowances; payment method required for R2 |
| Tencent CloudBase | Mainland China access and private sync | No for personal evaluation | Free environment |
| macOS (Apple Silicon) | Local workspace or Cloudflare | No | Free |

### 1. Use now — no setup

Open **[Life Ledger — Local only](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=en)** in a current browser. No account, download, terminal, Node.js, or cloud setup is required.

It opens blank. If you used the local edition before 2.0, your earlier records were not deleted: they are kept in a backup in that browser, and **Settings → Restore earlier records** puts them back.

Your records save automatically in that browser on that device. On a phone, use the browser menu to choose **Add to Home Screen** or **Install app** for a full-screen PWA that also keeps its app shell available offline.

Before changing device, browser, or browser profile, open **Backup & restore**, export **All history**, move the JSON file privately, and restore it on the new device. A shared URL does not synchronize two devices; use Cloudflare or CloudBase below when you need live cross-device sync. See [Backup and restore](backup-and-restore.md).

Export each month of photos as `.llmedia` in addition to the All history JSON. Keep the original material for Insights separately.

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

Select [**Deploy to Cloudflare**](https://deploy.workers.cloudflare.com/?url=https://github.com/zubin-li/life-ledger-deep-review). Cloudflare will copy the public repository and guide you through provisioning or binding the Worker, D1 database, and private R2 photo bucket used by the complete edition before it applies migrations and deploys the app. Existing resources should be reused. The first R2 setup enables a pay-as-you-go subscription: checkout currently starts at $0 and normal personal use is expected to stay within the included allowances, but overages are billable. The app's storage and operation safeguards are not a Cloudflare account-level spending cap.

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

The complete Cloudflare edition keeps compressed photo memories in a private R2 bucket and can optionally connect to Google Calendar in read-only mode. Google Calendar requires your own Google OAuth web client and four Cloudflare secrets; no Google credential is bundled with the repository. Setup steps, the R2 billing boundary, and the exact privacy boundary are documented in [Self-hosting](self-hosting.md).

See [Self-hosting](self-hosting.md) and [Cloudflare Access setup](cloudflare-access.md) for the complete walkthrough. If a coding agent will perform the setup or upgrade, copy the [one-pass Codex deployment prompt](deploy-with-codex.md); it inventories and reuses existing resources, pauses at the R2 billing decision, and verifies every service before reporting success.

### 5. Deploy with Tencent CloudBase in mainland China

CloudBase is the recommended mainland-China path. It uses Tencent-hosted static files, email OTP authentication, and a creator-only document collection in **your own** CloudBase environment.

### 6. macOS

[Download the Apple Silicon build from the latest release.](https://github.com/zubin-li/life-ledger-deep-review/releases/latest) · [Mac + Cloudflare](macos-cloud.md)

## Bank statements

In **Money → Import bank statement**, select a supported bank CSV or German Amex XLSX. Check the account, dates, duplicates and transfers in the preview before saving. To verify a surprising total, open the category and check its transactions. No AI key is needed.

**Optional AI sorting:** imports work without AI. Add your own key for any OpenAI-compatible service (OpenAI, Gemini, DeepSeek, Qwen, Kimi, Mistral, OpenRouter are preset: pick one, choose a model, paste your key; any other service works with its address). After a monthly import the AI names merchants and fills the categories it is sure about; the rest stays open for you. Redacted, deduplicated merchant, payee and note text goes to the service you chose. Notes may still identify people. Every AI change can be undone. The key stays in this browser, outside sync and backups.

## Insights import

In **Cloudflare → Insights**, choose **Import** and select JSON prepared by an external tool. The app displays your sources and analysis; it does not generate verdicts from screenshots. Reimporting a week replaces its cards. Up to three items flagged `top` appear in Week.

```json
{
  "format": "life-ledger-insights",
  "version": 1,
  "week": "2026-W48",
  "items": [
    {
      "id": "reading",
      "title": "Close the book",
      "core": "Recall three ideas.",
      "category": "Insights",
      "top": true
    }
  ]
}
```

Each item needs `id` and `title`. Optional images are stored in the workspace’s private R2 bucket. Use a unique ID per item within a week.

`"images": [{"name":"note.jpg","data":"data:image/jpeg;base64,…"}]` · `capturedAt` (YYYY-MM-DD) · `quote` · `review` (`verdict`, `flaws`, `boundary`, `meaning`) · `fact_check` (`status`, `note`, `url`)

## Data ownership

Sync is not a backup. Cloudflare Access is not end-to-end encryption; administrators may be able to read records. Optional voice recordings go to Workers AI. Only a saved draft enters the journal. Google Calendar is opt-in, read-only and Cloudflare-only.

Local records belong to this browser profile. Export a full backup before clearing site data or switching devices. For sync, use your own deployment. [IndexedDB](../public/state-store.js) · [Backups](backup-and-restore.md) · [Cloudflare](self-hosting.md) · [CloudBase](cloudbase-china.md)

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

Check current quotas and renewal terms before deploying. [CloudBase costs and domains](cloudbase-china.md#what-it-costs).
