<img src="docs/images/hero-sage-en.svg" width="100%" alt="Life Ledger — Understand your past. Shape your future.">

<div align="center">

[English](README.md) · [简体中文](README.zh-CN.md) · [Deutsch](README.de-DE.md)

**We take in more than ever, and write down almost nothing.**

Feeds, saved posts, screenshots, card payments: the input piles up while our own days pass unrecorded. Life Ledger is a private place to build the opposite habit. A line on how today felt, what happened, a moment worth keeping. Revisit the posts and images you saved, see where the month's money went, and let weekly and monthly **Deep Reviews** turn scattered days into a story you can learn from.

Your own AI takes care of the tedious part, so a month of bank statements is one import instead of daily bookkeeping. Use it in the browser or on your Mac, or host it yourself to sync across your devices. It is open source, so you can keep adding what your life needs. Not another productivity app: a way to build your life on your own terms.

<p>
<img alt="Release" src="https://img.shields.io/github/v/release/zubin-li/life-ledger-deep-review?style=flat-square&color=173d36&label=release">
<img alt="Local-first" src="https://img.shields.io/badge/local--first-5c8a70?style=flat-square">
<img alt="Self-hostable" src="https://img.shields.io/badge/self--hostable-5c8a70?style=flat-square">
<img alt="Bring your own AI" src="https://img.shields.io/badge/bring_your_own_AI-B5452D?style=flat-square">
<img alt="License" src="https://img.shields.io/badge/license-FSL--1.1--MIT-173d36?style=flat-square">
</p>

[**Try sample data ↗**](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=en&local-preview=demo-showcase-v1)　·　[Start locally](https://zubin-li.github.io/life-ledger-deep-review/?mode=local&lang=en)　·　[Mac](https://github.com/zubin-li/life-ledger-deep-review/releases/latest)　·　[Take the tour](docs/SHOWCASE.md)

</div>

<a href="docs/SHOWCASE.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/en-cover.png">
  <img src="docs/images/en-tour.gif" width="100%" alt="Mood, a walk along the Spree and a monthly reflection">
</picture></a>

No account needed for local use. Hosting and AI are optional. [Still image](docs/images/en-cover.png)

## Why Life Ledger?

Most productivity tools ask what you should do next. Life Ledger asks a different question: **What did it take to get here?** The goal is not to turn life into numbers but to understand it. Your data belongs to you, and so does your history.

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

The health cards on Today open their own Review, with your personal baselines, sleep timing, vital trends and daily history.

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

Missing a card or a review you want? Build it. Life Ledger is meant to grow with the life it records.

[FSL-1.1-MIT license](LICENSE) (source available; becomes MIT two years after each release) · [Changelog](CHANGELOG.md) · [Roadmap](docs/ROADMAP.md) · [Report an issue](https://github.com/zubin-li/life-ledger-deep-review/issues)

Please use fictional examples in reports. Never attach personal statements, journal entries or backups.

Backup safety: photo/video walls are not included in JSON or `.llmedia` backups. The in-app clear-records action now preserves wall media on this device; clearing browser/site data externally still removes it. A pending restore must be undone before another restore. Undo keeps a local recovery archive (up to five snapshots, then stops); export current records before recovery. Old bank imports without a post-import snapshot, or imports with later edits/links, cannot be safely undone automatically. AI keys and automatic processing are separate settings: automation is off until you explicitly consent to sending merchant/note text and applying names/categories. Manual suggestions still require confirmation.
