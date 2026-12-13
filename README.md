<img src="https://capsule-render.vercel.app/api?type=waving&height=230&color=0:10231d,55:143e37,100:2f7a63&text=Life%20Ledger&fontColor=f4efe6&fontSize=58&fontAlignY=36&desc=Understand%20your%20past.%20Shape%20your%20future.&descSize=20&descAlignY=57&animation=fadeIn" width="100%" alt="Life Ledger — Understand your past. Shape your future.">

<div align="center">

<img src="public/assets/app-icon-192.png" width="72" alt="Life Ledger logo">

[English](README.md) · [简体中文](README.zh-CN.md) · [Deutsch](README.de-DE.md)

Life Ledger brings your days, your money and the ideas you save into one private record. It keeps that record organized, with your own AI where it helps, and turns it into weekly and monthly **Deep Reviews**: what changed, what worked, what to carry forward.

<p>
<img alt="Release" src="https://img.shields.io/github/v/release/zubin-li/life-ledger-deep-review?style=flat-square&color=143e37&label=release">
<img alt="Local-first" src="https://img.shields.io/badge/local--first-2f7a63?style=flat-square">
<img alt="Self-hostable" src="https://img.shields.io/badge/self--hostable-2f7a63?style=flat-square">
<img alt="Bring your own AI" src="https://img.shields.io/badge/bring_your_own_AI-BB4629?style=flat-square">
<img alt="License" src="https://img.shields.io/github/license/zubin-li/life-ledger-deep-review?style=flat-square&color=143e37">
</p>

[**Try sample data ↗**](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=en&local-preview=demo-showcase-v1)　·　[Start locally](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=en)　·　[Mac](https://github.com/zubin-li/life-ledger-deep-review/releases/latest)　·　[Take the tour](docs/SHOWCASE.md)

</div>

<a href="docs/SHOWCASE.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/en-cover.png">
  <img src="docs/images/en-tour.gif" width="100%" alt="Mood, a walk along the Spree and a monthly reflection">
</picture></a>

No account needed for local use. Hosting and AI are optional. [Still image](docs/images/en-cover.png)

## Why Life Ledger?

Most productivity tools ask what you should do next. Life Ledger asks a different question: **What did it take to get here?**

> 15 November · Walked home along the Spree after work; great sunset. At least one evening a week without overtime.

A month later, you find that entry again. Did you actually keep an evening free each week?

## Record today

Choose a mood and jot down why. Add a photo if you took one. On days when writing feels like work, a sentence is enough.

<a href="docs/images/gallery/en-01-today.jpg"><img src="docs/images/gallery/en-01-today.jpg" width="100%" alt="Mood and plans for today"></a>

Move, resize or hide cards for your plans, habits, photos and focus time. You can start without setting a single goal.

<a href="docs/images/gallery/en-06-card-library.jpg"><img src="docs/images/gallery/en-06-card-library.jpg" width="100%" alt="Choose your cards"></a>

## Look back on the week

Find the walk in your timeline and see the river as it looked that evening. Open Week to compare what you planned with what you did. Leave room in your weekly reflection for the things that never made it onto a list.

<a href="docs/images/gallery/en-20-walk.jpg"><img src="docs/images/gallery/en-20-walk.jpg" width="100%" alt="15 November"></a>

<a href="docs/images/gallery/en-02-week.jpg"><img src="docs/images/gallery/en-02-week.jpg" width="100%" alt="Weekly goals and results"></a>

Zoom out to your longer-term goals. A few weeks in, does the plan still fit?

## Your personal ledger

**Do I still use that subscription?** Preview a bank statement before you import it. Follow the money in and out of one account or switch to all accounts without double-counting transfers between them.

<a href="docs/images/gallery/en-08-ledger.jpg"><img src="docs/images/gallery/en-08-ledger.jpg" width="100%" alt="All accounts"></a>

Go from a spending category to a fixed cost or subscription and check the individual transactions. You can reuse merchant names and import statements without AI.

<a href="docs/images/gallery/en-22-subscriptions.jpg"><img src="docs/images/gallery/en-22-subscriptions.jpg" width="100%" alt="Subscriptions and renewals"></a>

## Saved ideas and Insights · Cloudflare only

The next charge reminds you of a question you saved: **Is annual billing always cheaper?** Read the arguments again before you renew.

<a href="docs/images/gallery/en-19-detail.jpg"><img src="docs/images/gallery/en-19-detail.jpg" width="100%" alt="Is annual billing always cheaper?"></a>

Import weekly cards prepared in another tool. Revisit sources, fact checks and the reasoning behind a claim. Life Ledger doesn’t read your bookmarks, judge the claim for you or automatically link it to a transaction.

## A deeper monthly review

**What happened to those evenings?** Reread the entries after that walk. Compare how you felt with changes in your habits, goals and spending. Charts can point you to days worth revisiting. They can’t tell you why things changed.

<a href="docs/images/gallery/en-04-monthly-review.jpg"><img src="docs/images/gallery/en-04-monthly-review.jpg" width="100%" alt="Monthly review"></a>

Leave yourself a note for next month: “Keep Wednesday evening open. No need to fill it yet.”

## Optional AI assistance

- **Voice reflection** (Cloudflare only): when you record, Cloudflare Workers AI transcribes the audio and prepares an editable draft. Only what you save goes into your journal.
- **Sort a month in one go**: in Settings, pick your AI provider (OpenAI, Gemini, DeepSeek, Qwen, Kimi, Mistral, OpenRouter are preset; any OpenAI-compatible service works), choose a model and paste your own key. Your key, your provider, your bill; it stays in this browser. Import your bank statement once a month: the AI cleans up merchant names and files every transaction it can recognise into a category. Anything it is unsure about stays open, usually just a few for you to pick. No daily bookkeeping: one session a month gives you a clear picture of where the money went. Every AI change can be undone.

## Where your data lives

Local records stay in this browser profile. **Local storage is not a backup.** Before you switch devices or clear site data, export **All history** as JSON and export photos separately by month as `.llmedia` files. Keep those readable backups private.

If you self-host, your records live in the cloud environment you choose. Cloudflare sync is not end-to-end encrypted. Account administrators may be able to read your data. [Privacy and third parties](PRIVACY.md) · [Backup and restore](docs/backup-and-restore.md)

## Get started or self-host

- [Start in your browser](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=en) without an account. Add it to your phone’s home screen. The [Mac app](https://github.com/zubin-li/life-ledger-deep-review/releases/latest) works locally or with Cloudflare.
- [Host on Cloudflare](docs/self-hosting.md) for sync, Insights, optional voice reflection and read-only Google Calendar. [Tencent CloudBase](docs/cloudbase-china.md) offers a separate sync option with a different feature set.
- [Read the guide](docs/GUIDE.md) for imports, card formats, hosting costs and development commands.

## Product gallery

[Explore the desktop and phone views →](docs/SHOWCASE.md) · The same scenes in all three languages, with fictional data throughout.

## Open source

[MIT license](LICENSE) · [Changelog](CHANGELOG.md) · [Roadmap](docs/ROADMAP.md) · [Report an issue](https://github.com/zubin-li/life-ledger-deep-review/issues)

Please use fictional examples in reports. Never attach personal statements, journal entries or backups.

<img src="https://capsule-render.vercel.app/api?type=waving&height=110&section=footer&color=0:2f7a63,100:10231d" width="100%" alt="">
