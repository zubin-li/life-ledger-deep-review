# Changelog

All notable changes are documented here.

## [Unreleased]

- Mac app, local workspace: photo backups (`.llmedia`) no longer have the 160 MB limit. They are saved and opened in small pieces, a failed or interrupted save leaves the file it was replacing as it was, a full disk or full device is reported as such, and a damaged file is reported as a bad photo backup. A month of photos is no longer held in memory at once, and a photo or record that was changed in the file after the preview is not restored (both also on Android). Stored photos that have lost their content are named before a photo backup is written; it then goes without them or not at all, and never makes an unreadable file (on every platform). The file format is unchanged; JSON imports stay limited to 50 MB.
- Backup: when a second file is chosen while the first is still being read, the one chosen last is shown and restored. The first could take its place when it was ready. Clearing the choice or closing the dialog stops it too, and the question before a restore names the file.
- Backup: day, week and month files now say which transfers you had confirmed. After a restore, a confirmed card repayment stays a transfer instead of counting as an expense when the card's statement is missing. Files exported before stay as they are.

## [2.3.11] - 2027-01-02 (Mac 3.3.11)

- Sync (CloudBase edition): a device that was left open no longer replaces text another device saved in the meantime. Before each upload it takes in the cloud copy first, and a cloud copy it cannot read is left untouched (#144).
- Voice reflection: a slow save that finishes after the dialog was closed and opened again no longer closes or clears the new recording. It still says whether the earlier reflection was saved (#146).
- Money: a typed exchange rate that cannot be read, such as "0,9." or "0", is no longer replaced by the stored rate. The entry is not saved and the form says why; an empty rate field still uses the stored rate (#141).
- Money: "Always use this category" is cleared when the note changes to another merchant or another category is picked, and asked again. It could be saved for a different note and file later entries under the wrong category (#143).
- Backup: restoring an older complete backup over the sample workspace now says first when the file has no Money records or Horizon plans, because those on the device, your own entries included, are removed. You can cancel and export first (#140).
- "Clear this device" no longer leaves behind records that another open window wrote after this one started, such as the sample opened in a second window. Clearing is refused with a message instead; after a reload it removes them too. Photos stay as before (#139).
- Backup: restoring a day, week or month only adds to the ledger. It brings the missing entries with the accounts and categories they need, and leaves the ones here as they are: it no longer puts back old balances, names, budgets, fixed items, currency or monthly budget, and never adds a fixed item. A transfer you had confirmed stays one. A complete backup works as before.
- Money: a fixed item that an old import had already paid is no longer posted a second time because the import was still in its old category; one such import settles one fixed item, and entries already posted twice stay (#114).
- Today: a word an input method had not finished when the day changed is no longer saved after switching back to that day (#132).
- Week: a window left open from Sunday to Monday moves to the new week, so a reflection or goal written on Monday is no longer saved under last week; another week picked by hand stays open, and a goals card that stays on last week names that week in its heading. A word still being composed with an input method stays in its week, text dictated in the middle of a word is saved, dictation stays with the week or day it was started for, and closing the voice dialog from the Mac menu stops its recording. A weekly voice recording no longer sends habit names, focus topics or goals along when midnight passes or the page is redrawn (#113).
- Backup: restoring a day, week or month no longer overwrites goals, plans or reviews on this device. Goals already here stay as they are and only missing ones are added, each with an id of its own so that ticking or deleting one leaves the others alone; where two review or weekly texts differ, both are kept (#134).
- Habits: original starter habits with check-ins are no longer replaced by the current starter set at a start. This could still happen at the first start after an update, when a backup had been restored with an earlier version (#112).
- Sample data: "Clear demo" and "Reset preview demo" are offered only while the sample is unchanged, and check again after the question. They used to replace every record, including your own. Once anything was changed or a photo added, and for samples stored by earlier versions, the notice points to a backup and Settings instead. The adjustments at start, the update to a newer sample, a language switch and restoring a part of a backup use the same check, and automatic tidying leaves the sample alone.
- Sample data: a sample that is still on a device is no longer removed by itself at start. It stays, with the notice that says it is fictional, until you clear it. However it ends, nothing of it stays in sight; after a restore, "Undo last restore" brings all of it back.
- Clearing, resetting, restoring and undoing now write everything in one step and then load the page again. A save, a sync or another part of the page could bring the replaced records back, or a write that had failed could take effect later. When the write fails, your records are as before and you are told. A restore is not started while a sync does not end, a photo wall is still uploading, or the Mac app's cloud window cannot reach its server.
- "Clear this device": behind the sample link it asks first and leads to a blank workspace. It also takes the archive of earlier undos and a copy that an early version left behind, and is finished at the next start if it was cut off. Its texts now say what stays: your photos.
- Backup: "Undo last restore" asks first and keeps a name or photo that was changed after the restore. A restored name counts as the newest on all devices. A complete backup without a name or photo keeps the current one. In a synced edition a restore waits for a running sync, so that a late upload cannot delete again what the file brought back.
- Settings: "Restore earlier records" can be undone including the settings, does not replace a waiting undo copy, and says so.
- Sync (hosted edition): a money entry added in the moment a download was being written is uploaded. It used to stay on this device only, and a later download removed it here as well, without a message.
- Backup: a file exported from the sample workspace no longer contains your own name and profile photo. Restoring such a file leaves the ones on the device alone.

## [2.3.10] - 2026-12-31 (Mac 3.3.10)

- Review: focus time removed (headline card, focus review, focus vs spending chart and insight; Today keeps its focus card); the monthly reflection box removed (saved texts stay in the data); detailed metrics always expanded; weekly and monthly habits moved under "which weekday is steadiest".
- Timeline: the Monthly tab is replaced by Yearly (next to Weekly), a feed of years newest first with an always-open year-in-review box per year, saved as `reviews["YYYY"]` and included in ranged backups; and Year stats (last tab), one year at a time with figures, mood and a month table.
- Today: a day note typed with an input method (Chinese, for example) is saved. The words stood in the field but were gone after a reload, unless something was typed without the input method afterwards.
- Today: a day's note from another device is no longer lost when it reads the same as something written here for another day, in the note on Today, its larger window and the day drawer. Dictation and the larger window go by the day the note shows.
- Review on the phone: the "jump to chart" button that was tapped stays highlighted until you scroll. Before, the highlight could move to another button on its own. A tap while the charts are still being drawn also ends at the right place.
- Tests: the import of 10,000 bank rows is no longer timed; `tests/bank-import-cost.test.mjs` counts how the work grows with the rows, so a slow machine no longer fails it.

## [2.3.8] - 2026-12-31 (Mac 3.3.8)

- Review, Health: an overall verdict on top, and under steps, exercise, sleep, resting heart rate, HRV and VO2 max a short guide: what the measure is, the reference range (WHO 2020, AASM/NSF, AHA, FRIEND 2022 and other cited sources), a verdict for the chosen window and how to improve. VO2 max is placed by age and sex; HRV is judged against your own 60-day range.
- Apple Health import also reads exercise minutes (counted once across Watch and iPhone, for the WHO 150 minutes a week) and birth date and sex from the export (for the age and sex references).
## [2.3.7] - 2026-12-31 (Mac 3.3.7)

- Today, Daily Foundations (Mac app and desktop browsers): the strip can be dragged with the mouse from anywhere, cards included; a drag past 40px turns one page, a plain click still ticks the card. The page dots no longer bounce back to page 1 halfway through the scroll. Before, page 2 was reachable only by ticking off page 1.
- Android: release builds use the id `app.zubinli.lifeledger` through the overlay `src-tauri/tauri.android.release.conf.json`; test builds keep `app.zubinli.lifeledger.androidtest`, so both can be installed side by side. `versionCode` is now an explicit integer starting at 2002000, above the build delivered on 2026-12-07, and Android has its own `version`, starting at 1.0.0, which Settings shows as "Android 1.0 (android-v1.0.0)" (#86). A test app installed earlier has a higher code and needs `adb install -r -d` once (debug builds) or an uninstall.
- Android: the native backup bridge is now injected before the page scripts run. It could be lost at start, and then backup export and import did not reach the system file picker and Back left the app at once.
- Docs: `docs/android-build.md` describes the Android test build on Windows and how to check it in an emulator; the generated permission files of the Android backup commands are now tracked like the others.

## [2.3.6] - 2026-12-28 (Mac 3.3.6)

2.3.5 was never released (its tag points at the 2.3.4 code and its release run was cancelled).

Remaining items of advisory GHSA-555x-gc7x-c258, tracked as GHSA-qqg8-6rg8-w5mc.

- Mac app (M7-15): after switching cloud address, the cloud window refuses to load any earlier deployment, and the app's commands (alerts, confirmations, menu language, switch workspace) refuse a page that is not the current deployment, e.g. one restored from the back-forward cache. Tauri cannot revoke the earlier capability, so both checks are needed.
- Release (M8-9, step 2): the macOS build signs its update archive with a throwaway key; a separate `sign-update` job, the only one given the real key, installs packages without running their scripts, signs the archive with the lock-pinned Tauri CLI and checks the signature against the app's public key with minisign before the feed is written.

## [2.3.4] - 2026-12-28 (Mac 3.3.4)

Security hardening from advisory GHSA-555x-gc7x-c258 (fixes by @fangxiao-dev, PR #79).

- Deploy verification (M8-8): the Access credentials are sent only over https (http for localhost only) and redirects are no longer followed.
- Workflows (M8-9): actions pinned to commits, read-only token by default with write access only in the release and Pages deploy jobs (Pages build split from deploy), checkouts keep no git credentials.
- Tests: `npm test` on Windows runs the unit suite instead of silently running nothing (M8-1).
- Repository (M8-16): personal overnight files and local paths removed; the local QA cloud moved to `tests/fakecloud/`.
- Money: a saved AI key is used only with the provider address it was saved for; another address asks for its own key (M4-4).
- Money and backup: an unreadable currency code no longer takes the app down (it is shown as plain text; stored amounts and currencies stay unchanged), and restored insight links must be http or https (M5-6).
- Worker: writes to `/api/` from another website are refused; scripts without browser headers still work (M1-23). Frame, nosniff and referrer headers now cover every path (M1-34). A calendar sign-in can only be used up by the person who started it (M1-17).
- Android: the backup plugin opens only files the system picker returned in this run, separately for reading and writing (M7-14).
- Desktop: the app's own windows run under a Content Security Policy (scripts from the app only; https endpoints stay reachable); the cloud window is unchanged (M7-16).
- Mac app: switching workspace with a window already open is remembered, "Sign Out of Cloud" acts on the deployment the cloud window shows, and "Forget" no longer drops a remembered local workspace (M7-5, M7-6).
- Mac app: with the local and cloud windows both open, a menu command now runs only in the window it was meant for (M7-7).
- Mac app: "Forget" and "Switch Workspace" now say so when the remembered workspace could not be removed, instead of reporting success (M7-9).
- Cloudflare Pages edition: the same cross-site write check runs as an /api middleware (src/cross-origin.js is shared with the Worker), so M1-23 is fixed on Pages too.
- Ledger settings: a non-string default or secondary currency falls back to EUR/CNY instead of being stored (follow-up to M5-6).

## [2.3.3] - 2026-12-27 (Mac 3.3.3)

- Remaining 197 B/C/D findings of the deep review (PR #76): 165 fixed, 6 already fixed, 26 kept with reason (Mac-only checks without a real Mac run, test-suite quality, refactors without a bug, removed features, owner decisions). The 11 private security items are handled separately.
- Backup/sync: restore merges unless the device is untouched (accounts, categories, settings and learned rules compared, ids mapped); a conflict merge told to keep this device's side ignores record clocks; one storage release per failed photo upload.
- Google Calendar: account identity comes only from the primary calendar (kept through the 50-calendar cut); a legacy row is reused only when its own token proves the same account; stale event answers are ignored.
- Money: import account switch keeps hand-picked categories and unchanged match choices; keep-Other in the edit sheet; settings sheet Esc; a sheet closed before its slide-in frame no longer blocks shortcuts; clearing the device removes all on-device AI settings.
- Daily pages: habit restore keeps check-in order; optional daily habits rate correctly in month details; insights image purge runs once data is ready and only for on-device images; Health import converts only known units; recurring catch-up dates clamp to the month end; service-worker refresh kept alive; year list covers far years.

## [2.3.2] - 2026-12-27 (Mac 3.3.2)

- P1 data-safety batch (PR #74): one strict amount parser for form, quick entry and bank import; unreadable import rows listed; AMEX sign detection decided by date style on ties; merchant/PayPal category rules; edits keep refund direction; failed local saves never claim "saved"; "Other" never learned; bad budget text rejected.
- Bank import: hand-written entries matched not hidden, distinct bank ids not duplicates, hand-picked categories not paired as transfers, cross-account cash/card hint, bank row replaces an auto-posted fixed charge, wizard category per identical row.
- Fixed charges: deleted months stay deleted (undo restores), stable id per item and month, equal items and manual entries counted one-to-one. Backup/sync: Mac JSON backup bridge, shared 50 MB import ceiling, photo export rejects login pages, partial restore merges a day without overwriting this device, photo restore skips full days, load survives a failed write-back, "syncing" until uploaded.
- Today follows a new day, pending check-ins saved on hide, mood reason kept; long-range plans survive a bad phase, dialogs write into the stored copy; unique insight ids; older Health export only fills gaps; renamed default categories keep their name. Reviewed by Gemini and ChatGPT over three rounds; tests run in Actions.

## [2.3.1] - 2026-12-26 (Mac 3.3.1)


- Guard rollback command generation across split/compressed state formats. Reject stale IndexedDB writes from other tabs, preserve wall media when clearing records, protect consecutive restores and retain undo archives.
- Refuse bank-import undo after later edits or without a historical post-import image; never recompute confirmed or manually set card repayments. Separate AI key storage from explicit automatic-send/apply consent in English, Chinese and German.
- Adapt restore tests to async persistence, retain duplicate-transfer undo coverage, reject ambiguous bank/manual merges, and protect editor caret/IME and foreign edits without reliable rates. Tests added for Actions; not run locally.
- Diary drawer, timeline detail, journal pop-out and week/month reflections keep both texts when a sync changes the note while you type (another device's text first, then yours), instead of silently dropping one. Restore undo archives rotate at five instead of locking restores; import undo works after picking categories in the wizard.


- Preserve unsent edits across first sync, authentication failures and conflict persistence; save merged records before advancing the sync baseline. Isolate demo cloud, focus and restore state and retain legacy demo records.
- Respect rejected bank/manual merges, reject duplicate merge targets, read DKB income counterparties from the payer column, retain booked foreign amounts when editing, and discard stale exchange rates. CSV drops use the bank import wizard.
- Report voice save and Android backup close failures, cancel pending microphone requests, save timeline notes immediately, and keep week navigation from retargeting the daily journal. Mac backup replacement uses a synced temporary file; media restore validates bytes before replacing records.
- Full backups and restore undo carry long-range planning. Older full backups keep local planning. Reject unknown restore scopes and malformed nested records.
- Date-limited ledger exports omit import undo history, learned merchant hints, owner names and account IBANs. Cash cleanup preserves manual entries and imports without matching bank references.

## [2.3.0] - 2026-12-26

Mac 3.3.0. Same look, finished foundation: every screen is now a React component on the shared data core, so new features no longer have to be squeezed into old page scripts.

- Foundation: the 22 classic page scripts (about 26,000 lines, most of them building screens from HTML strings) are gone; their data logic moved into `core/`. Today, Week, Long-range, Timeline, Money (all sheets, import wizard, category manager, pickers), Review, Insights, Habits, settings, backup, Google Calendar, voice reflection and photo memories render as React components; buttons, menus and tabs use React Aria; design values come from one token file.
- Data core (`core/`, shared by web, Mac and Android) now also holds bookkeeping, analytics, planning rules, focus timer, media backup and Health parsing. UI writes go through `LifeLedgerData.update`; the page-global runtime is gone and modules import each other.
- Fixes found while converting: Today's quick spend works before Money has been opened; the week calendar refreshes once Google events have loaded; ISO week keys are right at year boundaries; full backup restore no longer stops halfway; the Calendar button reads "connected" to screen readers once connected.
- Styles: removed about 2,100 lines of overridden or unused rules; the look is unchanged (screenshot gate 60/60).

## [2.2.0] - 2026-12-22

Mac 3.2.0. Same look, new foundation: the app is smoother, and future features have a defined place instead of being added to one huge script.

- Foundation: the 12,000-line app script is now 26 feature modules (`ui/legacy`) assembled at build time; data loading, sync merge and saving have one owner, and new code changes data only through `LifeLedgerData.update`. New screens are React components (`ui/`); automatic checks keep the old code from growing, keep direct state writes and storage/cloud access from spreading, and fail the build when the assembled script drifts.
- Speed (real 12-11 data, CPU slowed 4x): tapping a mood 200 → 80 ms; first switch to Review 230 → 115 ms; Money ~150–200 → ~140 ms, with its charts drawn right after the page appears; Week and Today stay under 60 ms on first open. Only the visible page re-renders after a change.
- Keep weekly reflection drafts and focus intact during sync, clearing and IME input; grow hidden-page text on entry and make animation restarts and deferred layout work reliable across frames.

- Batch animation restarts and post-render geometry reads to reduce forced layouts when switching Review and Money; keep existing styling and storage.

- Week goals, reflection and navigation now use the existing React foundation without changing storage or styling. Habit pagination realigns after resizing or returning to Today, and React owns its motion decorations.

- Freeze the existing stylesheet cascade in one legacy layer, add isolated foundation tokens for future page migrations, and remove verified unused selectors. CSS layer and important-count guards prevent new override sheets.

- Review and Money reuse read-only ledger calculations during each render and bucket daily spending once; hidden Review details wait until opened. Money chart, logo and import scripts and Today editing drag support load on demand, while remaining in the offline cache.

- Daily Foundations now uses a React island over the existing state and CSS. Habit reordering uses clipped Motion layout animations instead of page-level View Transition snapshots; data and sync formats are unchanged. The checked-in UI bundle has a deterministic rebuild guard.

## [2.1.12] - 2026-12-17

- Health cards now open a data-gated Health Review with 7/30/90-day comparisons, sleep timing, vital trends, monthly steps and an exact daily table. Today shows seven daily step values, a prior-30-day baseline, partial-day imports and bedtime/wake consistency. Health cards use the full-detail L size; existing order and visibility are preserved.

## [2.1.11] - 2026-12-17

- Steps and vitals from the same Apple Health import. Daily steps count each stretch of time once (Watch first, then iPhone, then other apps by volume; a lower source only adds the part of its record no higher source covered), the rule public export checkers use to match the Health app instead of adding the Watch and iPhone together. New Steps card: the day's steps, the last 7 days, and the 30-day average against the same 30 days last year. New Vitals card: resting heart rate and HRV over the last 7 days against the 60 days before (arrows only for real changes), VO2 max against a year ago. The Sleep card note now shows the 7-night average and how far apart the bedtimes were. About 13 months are kept (~20 KB). Both cards stay hidden until an import has data.

## [2.1.10] - 2026-12-17

- Review no longer freezes the Mac app. Switching the ledger month on Review quickly (left/right) made the number roll animation feed its own half-finished text back in, so every switch doubled the habit table's numbers ("29%73%73%29%…", 1.3 million characters after four switches). WebKit then spent minutes measuring that text and the window hung. The outgoing number is now drawn from an attribute, so a value can never grow; this also covers the ledger totals and +/- steppers that use the same animation. Moving the mouse over Review cards is also about 15× cheaper: the light-follow effect now updates only its own layer instead of restyling the whole card.
- Apple Health sleep, checked against a real export (2019–2026, 7 sources): summer nights now show the right bed and wake time (Health writes every date with the offset of the export moment, so times are re-read in the device's time zone); a daytime sleep is counted as a nap instead of stretching the night; screen-time and white-noise apps rank below real trackers; only the last year is kept so the import does not weigh down every sync.
- Apple Health sleep import. Settings → Data → "Import Apple Health sleep" (or the Sleep card's Update button) reads the export.zip from the iPhone Health app (picture → Export All Health Data) right on the device: the zip is streamed, only sleep records are kept, and each night becomes one small summary (time asleep, bed and wake time, deep / core / REM / awake, in bed). The night belongs to the day you wake up; when the Watch and the iPhone both recorded it, the source with sleep stages wins instead of adding both. Re-importing a newer export replaces those nights and keeps older ones. The new Sleep card on Today shows the selected night and, in the large size, the last 7 nights; it appears by itself after the first import. Sleep syncs and backs up with the rest of the data.

## [2.1.9] - 2026-12-16

- Sync no longer stops silently. A short Cloudflare error (503, error 1102) was treated as "sign-in expired": the Mac app stopped uploading and pulling until it was restarted, so check-ins, moods and notes from 12-14 to 12-16 stayed on that Mac. Now only a real sign-in problem (401/403 or the Cloudflare Access login redirect) pauses sync, with a visible message; temporary errors are retried with growing waits (4 s up to 5 min), and coming back to the window or reconnecting checks again, so sync resumes by itself.
- While uploads keep failing but downloads work (the 12-14 pattern), retries keep backing off instead of resending the whole state every 4 s. Three merges in a row that still race another save are retried later instead of stopping. A full cloud store (413) says so instead of "network issue". A signed-out device that finds no cloud copy yet can upload again once signed in.
- A check-in no longer uploads the whole 3 MB. Money records (changed by the monthly import) and screenshot insights (changed by the nightly import) are kept in the cloud once and only sent or downloaded when they actually change; a daily edit sends the small rest (~70 KB). This removes the memory errors (1102) that stopped syncing on 12-13/12-14. Older app versions keep working unchanged. Needs D1 migration 0007 (new table, nothing existing is changed).

## [2.1.8] - 2026-12-14

- Sync no longer drops edits when two places save at once. Before, when the phone, another computer or the nightly screenshot import saved first, this device kept only its money records and the rest of its unsent edits (check-ins, moods, notes) were replaced by the cloud copy; a pull could also replace unsent local edits whenever the cloud copy was newer. Now each device remembers the cloud copy it last agreed with and merges both sides: what changed only here is kept, what changed only elsewhere is taken, and only a value edited in both places goes to the later save. Edits made while an upload is under way are uploaded next instead of being marked as saved.

## [2.1.7] - 2026-12-13

- AI settings: no default AI service any more. Pick a provider from the preset list (OpenAI, Gemini, DeepSeek, Qwen, Kimi, Mistral, OpenRouter, or any other OpenAI-compatible address), choose a model and paste your own key. "Test connection" loads the provider's live model list. Keys saved before this version keep working with DeepSeek, which was the only option then.
- README hero leads with "Understand your past. Shape your future."; the tour GIF shows the full six-category donut again.

## [2.1.6] - 2026-12-13

- AI sorting now works with any OpenAI-compatible service: Settings has optional API address and model fields (DeepSeek stays the default; only https or a model on this machine). The READMEs explain the monthly flow: import one statement, the AI sorts what it can, you pick the few it is unsure about.
- The README tour GIF combines both earlier tours into six frames: the overview cover plus the day, mood, money, pattern and monthly review story.

- Redesign the README and gallery images: every scene is now one composed picture (desktop window with the same moment on a phone, or a single enlarged card) on a shared backdrop that matches the cover, with the demo notice hidden and charts fully drawn. The gallery shows all 22 scenes openly instead of in collapsed sections. `node scripts/readme-art.mjs` regenerates every image in all three languages.

- Lead all three READMEs with daily journaling and reflection. Pair the same eight highlights and 22 gallery scenes on desktop and phone, update the animated and reduced-motion tours, and clarify local storage, external processing, backups and self-hosting.

- Rework the English, Chinese and German introductions, tours and setup guides around local use, personal finances, daily records and reflection. Refresh screenshots, motion previews, share artwork, metadata and data-handling notes.

## [2.1.5] - 2026-12-11

- Accounts: early builds filed a first bank import into an automatically created "Cash" account. Once the same statement was imported onto its real bank account, that "Cash" account held only copies. It is now retired automatically — only when every one of its entries has a same-date, same-amount twin on another account; its recurring rules move to that account. Current imports already match accounts by bank.

## [2.1.4] - 2026-12-11

- Storage: records now live in IndexedDB instead of localStorage (about 5 MB per site), so a large bank import no longer silently does nothing once the device copy grows past that limit. Existing records move over automatically on first start and are verified before the old copy is removed; a save that fails now shows a message instead of failing silently. Cloud sync stores large states gzip-compressed in the same row (limits counted in UTF-8 bytes), so the cloud copy keeps up with the device.

## [2.1.3] - 2026-12-10

- Money: a single-account view shows every real movement of that account; money to or from the owner's other accounts (card repayments, top-ups) is listed as "To own accounts" / "From own accounts" with the counterpart named, while the all-accounts view still nets these transfers out. History overview has a year picker (default this year, remembered). Review drops the daily-spending chart and the habit-score table, and the category comparison starts collapsed.

- Money: reconcile income, net refunds, spending slices, history and actual fixed/subscription charges through shared calculations; show missing card-statement periods with import access. Merchant icons can use a bundled brand, category glyph or initials and persist across backup/import (backup schema 4). Historical contract price changes remain fixed costs, refund rows are unsigned, and category names wrap.

- Money: count card repayments as spending when the preceding 45-day statement window has no imported card rows, automatically switch back after statement import, and preserve manual categories and import undo. Private receipts use other income while merchant refunds still offset purchases. Review uses Ledger category groups, omits unavailable difference columns, and labels net-refund averages.

- Money polish: infer coverage from imported bank boundaries without treating sparse interior months as missing, distinguish the running month, surface single-charge known subscriptions/fixed costs for confirmation, use whole-euro nonnegative chart axes, align monthly line segments, hide empty category comparisons, correct spending signs, and keep small bars and narrow-screen names readable.

- Money: refresh legacy uncategorized imports with merchant rules while preserving saved/manual choices; detect recurring patterns per account, keep fixed/subscription row labels aligned, wrap long names at words, separate candidate totals by currency, and exclude incomplete account periods from averages, budget suggestions and month comparisons. Historical recurring cards identify configured amounts and omit today-based due dates.

- Money: compact interactive 12-month history, spending/income flip breakdown with top payers and separate refunds, separate fixed-cost rows and subscription tiles, synced per-merchant grouping overrides, and hidden empty accounts. Review now owns monthly category comparisons against period averages and daily spending with labelled axes and an explained fixed-cost switch. Variable monthly essentials remain recurring candidates.

- Money: bundled merchant PNG logos with statement aliases and name-based fallback; PWA assets/cache move to 2.1.3. Incoming owner living-expense payments count as other income, including repair of previously auto-marked transfers. Shopping, groceries and dining are excluded from subscription suggestions, with clearer unconfirmed wording. Short company names retain their legal form, and Edit entry can rename a merchant across past/future entries or clear the saved name.

- Money: optional DeepSeek AI tidy on web/Mac, with a device-only key, redacted text-only requests, tickable name/category preview, explicit apply and one undo. Original bank notes are preserved; keys never enter ledger, sync or backups. Redaction covers reordered/accented holder names and all digits; requests cancel on close or key removal, stale rows and repeat applies are guarded, and oversized/empty suggestions are handled safely. No background AI requests.

- Money: monthly imports link to an account-scoped, Monday–Sunday review queue for the latest two populated months; earlier rows stay under one collapsed count. Category choices remember merchants, replace older exact-note rules and can apply to queued peers of the same sign. Fixed income is judged per historical credit using similar payer/currency credits (±10%) in two other surrounding months; current Settings sources need activity in the latest four statement months. Fixed and other income preserve the full total. Bank subscription choices live in settings, separate by currency and amount, never in auto-posting templates; existing manual templates retain their posting flow. Backup merges preserve source choices, category hints and dismissals; dismissing suggestions never overrides fixed categories.

- Money: confirmed credit-card repayments and owner-name movements stay transfers across import sessions; repayments pair by exact amount and up to ten days without dropping purchase rows. Imports recognise selected new card accounts, respect unchecked proposals, and can propose earlier automatically categorised card bills when that card is imported later; manual edits stay untouched and undo keeps the original snapshot. Device-local account selection scopes monthly totals, categories, history and entries to visible accounts, with in/out shown for transfers crossing the selection and stale choices falling back to all. Automatic categories retain an explanation in transaction details; manual edits clear it, and only known ambiguous keywords require whole-word matches so German compounds and numbered merchants keep matching.

- Money: import multiple banks in one batch with per-file account matching or new-account proposals, Sparkasse English CSV and Amex German CSV/XLSX support. Overlapping exports are deduplicated before own transfers and card repayments are paired; one undo restores the entire batch.

## [2.1.2] - 2026-12-06

Web 2.1.2 and Life Ledger for Mac 3.1.2.

- Money: bank payees read as names (PAYPAL *GOOGLE → Google, OPENAI *CHATGPT → ChatGPT, Lidl, EDEKA …) with offline brand icons (Simple Icons) or category icons (Lucide). Display only; stored bank text is unchanged and manual entries keep their own wording.
- Subscriptions: detection groups by the real merchant behind PayPal, ignores frequent supermarket runs, and no longer loses older subscriptions after an auto-posted one.
- Phone: the tab bar shows four pages (your nav order) plus *More*; the desktop sidebar is unchanged. Header illustrations step aside on phones and no longer cover controls on desktop.
- Readability: small and tinted text meets WCAG AA contrast in light and dark mode.
- Today, Week, Review, Long-range and Money layout fixes on phones (truncated titles, collapsed cards, chart labels, floating add button), touch press feedback, and hover states limited to pointer devices.

## [2.1.1] - 2026-12-01

Web 2.1.1 and Life Ledger for Mac 3.1.1.

- No edition shows fictional sample data by itself any more: the local web app, the Mac app and Android open blank, and a device that still holds the old sample drops it (records, plans, money, focus and the sample wall photos) once at start. Settings no longer offers *Load sample data*; the sample stays only behind the `?local-preview=demo-showcase-v1` showcase link. The restorable backup of pre-sample records is untouched.

- Android offline test build: backup export and import use Storage Access Framework (`ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT`) with `ContentResolver` streaming through a dedicated in-app plugin. Media `.llmedia` backups no longer cap at 160 MiB or assemble the full payload in memory during export; import preview and restore stream one photo entry at a time on Android. Desktop and browser backup behavior is unchanged.

- Browser tests for sync-conflict recovery, the all-habits celebration, and the review jump spy wait for the page state they assert, so a slow CI runner no longer races the check animation, the deferred cloud push, or scatter hydration.

- Insights (洞见 / Insights / Einblicke) sits between Timeline and Money in the cloud workspace only. The local page and the Mac app's local window hide the nav entry; a menu request to open it does nothing there. Import a weekly JSON file, mark cards, and up to three starred cards show on Week. Today is unchanged. In the cloud workspace the Mac View menu opens it with ⌘8; Money stays ⌘5.

- Money again opens on the day you came from (Today’s spending link, review month) and M / N open the add-entry sheet. The empty journal button focuses the visible reflection field. Browser tests follow the 2.1 Money page and Today cards, and the suite can no longer hang forever.

## [2.1.0] - 2026-11-15

Web 2.1.0 and Life Ledger for Mac 3.1.0. Includes every 2.0.11 / Mac 3.0.5 fix.

### Money page
- Picking a category in the chart shows that category's entries in the list, with its count and total; × clears it.
- The entry list is calm: one date line per day, no weekday or daily totals; filters sit behind one Filter button; tapping an entry edits or deletes it.
- Subscriptions and fixed costs open a read-only detail: who gets paid, account, next payment, yearly total and every payment found in your statements. Statements suggest likely subscriptions; manual editing is gone because the bank data is the source.
- Settings is a grouped list (currency, budget, categories, accounts, import, name).
- Card purchases that mention Mastercard/Visa are no longer filed as credit-card bills.

- Today cards open from the card itself: one stretched `tc-card-hit` (spending sheet, focus page without starting, weather settings, foundations editor, rhythm chart, mood drawer). Habit checks, heatmap cells, mood options and the focus start button stay separate. The spending quick-add pill and the foundations “Adjust goals” link are gone because the card now does that.
- Money categories are grouped (food, home, health & insurance, leisure, finance) through `parentId`. Existing category ids, transactions, budgets and rules stay put. One category picker replaces chip walls; the filter bar keeps a native `<select>` with `<optgroup>`. Settings opens a category manager for name, colour, group, fixed cost, archive and learned rules.
- Owner feedback pass **r17 FINAL** (2026-11-03): Antigravity review — **`spending`** in backup card sizes; ledger stats compare **no `+null%` / missing `%`**; Today quick-sheet **category chip** cycles + learned hint on save; **remove mobile ledger keypad**; subscription total **month-only expenses**; `v210.css` **5968** lines; **`.overnight/CHANGES-zh.md`**; **434** unit + **23** desktop tests.
- Owner feedback pass r16 (2026-11-03): Review Money **insight copy defers to `requestIdleCallback`** (`buildReviewLedgerInsightLines` / `is-insights-pending` skeleton); scatter hydrate also idle-scheduled; capture waits for hydrate; `fb-r16-*`; perf **maxLongTaskMs 62** (first scatter SVG); **434** unit + **76** browser tests.
- Owner feedback pass r15 (2026-11-03): Review Money scatter charts **hydrate one chart per animation frame** (`reviewScatterChartBlockJobs`); **`aria-busy` / `is-scatter-pending`** stay until all three SVG blocks mount (fixes jump-chip race); `fb-r15-*` + `fb-r15-mac-*`; perf **maxLongTaskMs 0–65** (review SVG still spikes on cold trace); **434** unit + **76** browser tests.
- Owner feedback pass r14 (2026-11-03): **D3** week insight **「最佳日」** joins KPI **`rollText`** roll-up; Review scatter **jump chips** queue focus while charts hydrate (fixes flaky browser test); dark **`motion-reduced`** ledger donut segment selector fix; **`compare-v2010.mjs`** re-run → `diff-v2010.json` (64–79% = 2.1 surface); `fb-r14-*`; perf **maxLongTaskMs 50** (review hydrate), CLS **0**; **434** unit + **76** browser tests.
- Owner feedback pass r13 (2026-11-03): **C5** dead ledger CSS removed (`.ledger-tx-date`, `.ledger-edit-cat`, swipe-hint, `.ledger-quiet`) → **6031** lines; **C1** Today card settings inputs on **`--ll-surface-float`** (v210 override); **Mac QA** `capture-mac.mjs` adds **ledger-nav** shot; `fb-r13-*` + `fb-r13-mac-*`; perf **maxLongTaskMs 0**, CLS **0**.
- Owner feedback pass r12 (2026-11-03): **D3** defer Review Money scatter SVG to the next animation frame (summary shell first, then charts) — nav perf **maxLongTaskMs 0**, CLS **0**; **C1** opaque **`dialog.tc-dialog`** (Today card library/settings) + browser test; fix duplicate dark-theme **ledger-tx-cat-chip** selector; scatter pending skeleton CSS; `fb-r12-*` screenshots.
- Owner feedback pass r11 (2026-11-03): **C5** repair corrupted **v230** CSS merge (stray `}` broke reduced-motion donut/heat rules); remove dead inline **ledger-budget** list styles → **6018** lines; **C1** Today **编辑卡片** / edit toolbar / **tc-bar** use opaque **`--ll-surface-float`** (no glass blur); browser test for edit toggle; **`compare-v2010.mjs`** re-run (64–81% diff = 2.1 feature surface); `fb-r11-*` screenshots + perf **maxLongTaskMs 67** (review scatter), CLS **0**.
- Owner feedback pass r10 (2026-11-03): **C5** `.overnight/prune-ledger-view-dead-css.mjs` removes dead **#ledgerView** wellness scatter CSS + budget-empty selectors → **6042** lines (−99); **D3** Today quick-entry sheet total uses **`rollText`** like the spending card; perf trace **maxLongTaskMs 0**, CLS **0**; `fb-r10-*` + Mac `fb-r10-mac-*` screenshots.
- Owner feedback pass r9 (2026-11-03): removed hidden **ledger-legacy-viz** DOM (wellness/budget list/chips); scatter empty + jump tests target **Review**; **C5** `.overnight/prune-ledger-legacy-css.mjs` → **6140** lines (−171); **C1 audit** opaque **`--ll-surface-float`** on settings/export dialogs, ledger popovers, habit pickers; `settings-dialog-opaque.browser.test.mjs`; perf trace max long task **64ms**, CLS **0**; `fb-r9-*` screenshots.
- Owner feedback pass r8 (2026-11-03): **C1** Today onboarding + sheet use opaque **`--ll-surface-float`** (fixes translucent `--card` glass); browser test for background alpha; **C5** merge 29× `@media (prefers-reduced-motion: no-preference)` blocks → **6285** lines (`.overnight/merge-no-preference-motion.mjs`); **C6** `compare-v2010.mjs` refreshed; `fb-r8-*` + Mac `fb-r8-mac-*` screenshots; capture adds **today-onboard** 390 shot.
- Owner feedback pass r7 (2026-11-03): **C4** headless weather probe (correct preview storage suffix) → `.overnight/weather-headless-compare.json` — cold start empty on **HEAD** and **v2.0.10** (no Open-Meteo in headless); seeded offline cache renders **11°** on both (**not a regression**); **v210.css** `--ll-anim-enter-*` tokens (`.overnight/consolidate-v210-css.mjs`, **6336** lines, −428 B); **2.1.0** docs note **Money** main view **donut-only**.
- Owner feedback pass r6 (2026-11-03): removed dead **treemap / chart-toggle** UI and CSS (~95 lines); **v210.css** 6421→6326; `.overnight/prune-ledger-treemap-css.mjs` + `.overnight/perf-nav-trace.mjs`; **compare-v2010** matrix refreshed; nav perf trace (max long task 58ms, CLS 0).
- Owner feedback pass r5 (2026-11-03): **View Transitions API** for sidebar page switches (`withViewTransition`, directional cross-fade); section **hairline marks** on Review / Timeline / Habits headers; scatter deep-link spotlight after `renderReview`; capture settle wait 450ms.
- Owner feedback pass r4 (2026-11-03): **FLIP** day-group expand on **Money** transaction list (`captureFlip`); dead ledger enter CSS trimmed; **habits-library-quiet** hairline asset; `pressBump` + subscription empty state (see r3 for stats cross-fade).
- Owner feedback pass r2 (2026-11-03): **Today quick-entry sheet** on Spending card; **Money** wellness block off main surface (legacy DOM for tests); `v210.css` −500 lines (deduped `prefers-reduced-motion`); `.overnight/MOTION-RESEARCH.md`; `LifeLedgerLedgerUI.quickAdd`.


Web 2.1.0 and Life Ledger for Mac 3.1.0. Bookkeeping (Goal 1) and overnight polish (Goal 2) ship in this release.

### Added

- **Bookkeeping (记账):** `state.ledger` (accounts, categories with icon/colour, transactions, budgets, recurring templates) in integer minor units + ISO currency; local save, cloud CAS payload, backup v3, demo sample, undoable delete. Sidebar **Money / 记账 / Finanzen** in all editions.
- **Quick entry:** natural-language field (`12,50 咖啡`, `-45 Miete gestern`, …), touch amount keypad, category chips, edit/duplicate/swipe-delete, opaque edit popover, recurring create/edit/delete with “Post now” and **Post all pending** (optional `recurringId` on generated rows).
- **Money views:** month overview, category **donut** (SVG; treemap removed in owner feedback pass), daily spend strip in month view, budget progress bars, search/filter, German CSV import/export (`;`, decimal comma, DD.MM.YYYY) with import confirm sheet.
- **Today — Spending today:** day/month totals with roll-up animation, 7-day mini sparkline, link to Money; mood pill (opens Review scatter), recurring **pending** pill (opens ledger due banner); first-visit syntax hint; quieter copy when history exists but today is zero.
- **Monthly review — Money panel:** spending summary; mood-, habit-, and focus-vs-spend scatters with hover/focus readout and keyboard roving; budget overspend list with optional mood correlation; habit spark `<title>` tooltips; wide three-column scatter grid; mobile jump chips + scroll-spy; collapsed **Detailed metrics** preview chips.
- **Integrations:** recurring-due accent on **Money** (current month), **Today** card, and **Review** summary (current review month only); ledger save refreshes Today widgets.
- **Sample workspace:** ~90 days EUR transactions, category budgets, recurring templates; demo aligns mood/habit/focus for insight copy.
- **Goal 2 polish:** Today hero daypart ambience, reflection streak on timeline, habit/review/ledger motion (`LifeLedgerInteraction` roll + retarget), shared `ll-empty-enter` empty art, settings/import dialog enter, long-range/week/habits stagger — styles consolidated in `v210.css` (formerly `v211`–`v232` slices).
- **QA:** ledger parsing/totals/CSV/backup/cloud-merge unit tests; Playwright `npm run test:browser` (17 suites) including fakecloud conflict/preview; `.overnight/fakecloud.sh` for offline Pages stand-in.
- **Polish (Batch 12–13 · overnight):** Money wellness mini scatters, heatmap/category filters, list subtotals and **Esc** clear; Today/Review deep links to Money by day or month; CSV import preview + drag-drop; habit/week/review/journal micro-interactions (**is-nav-press**, **is-chip-press**, **is-spend-press**, **is-stat-press**, **is-jump-press**, **is-heat-press**); global **M** + desktop keyboard hints; long-press edit; Mac **View → Money ⌘7**; empty-ledger **Add sample entry**; spend compare **≥ €100** money delta.
- **Polish (Batch 13 r10 · final):** Release screenshot set `capture-batch13-round10.mjs` (`b13r10-release-*`); overnight Batch 13 closed at **417** unit + **71** browser tests.
- **Polish (Batch 13 r1):** **Money** first-visit onboarding explains that starter categories are ready and offers **Add sample entry** (toast undo); spending compare hints show **currency** when the week/month delta is **≥ €100** (not only tiny baselines or +500% jumps).
- **Polish (Batch 13 r2):** **Today** daily reflection **autosaved** badge pulses after debounced save; mood buttons get **just-picked** press feedback (Today + drawer); **Today spending** day-over-day compare line uses number **roll-up** when the caption changes.
- **Polish (Batch 13 r3):** **Money** CSV import confirm shows a **scrollable preview table** (date, memo, amount); drag-and-drop **.csv** onto the ledger view; transaction list **outline pulse** after a successful import.
- **Polish (Batch 13 r4):** **Today** habit check/uncheck plays **just-checked / just-unchecked** card feedback with a **progress orbit** bump on complete; **Week** weekly goal toggles get a brief **just-toggled** check animation before re-render.
- **Polish (Batch 13 r5):** When every scored habit for today is done, the existing **celebration overlay** now also drives a stronger **progress-orbit** pulse and a short **habits card** highlight; **Review → Money** stat buttons get **is-stat-press** feedback before opening the ledger month.
- **Polish (Batch 13 r6):** **M** opens **Money** from any page and focuses quick entry; desktop **keyboard hint** row on the ledger page; touch **long-press** a transaction row to edit; **Review → Open Money** / recurring banner buttons share **is-stat-press** feedback.
- **Polish (Batch 13 r7):** **Review → Money** chart **jump chips** get **is-jump-press** tap feedback before scrolling; **Mac** **View → Money** (**⌘7**) matches the sidebar page (web still uses **M** for quick entry).
- **Polish (Batch 13 r8):** Sidebar **nav items** get **is-nav-press** on page switch; **Money** quick-entry **category chips** get **is-chip-press** when filling the amount field.
- **Polish (Batch 13 r9):** **Today → Spending today** amount and **Open Money** buttons get **is-spend-press** before navigation; **Money** **donut/treemap** toggles and **daily spend heatmap** cells get brief **is-mode-press** / **is-heat-press** feedback.
- **QA (Batch 13 r1):** Unit test for large absolute spend deltas; Playwright sample-entry onboarding (Chromium); structural Batch 13 r1 selectors.
- **QA (Batch 13 r2):** Playwright journal autosave pulse (WebKit) + mood pick (Chromium); structural Batch 13 r2 selectors.
- **QA (Batch 13 r3):** Unit test for CSV preview samples; Playwright import preview rows; structural Batch 13 r3 selectors.
- **QA (Batch 13 r4):** Playwright habit check pulse + weekly goal toggle (WebKit/Chromium); structural Batch 13 r4 selectors.
- **QA (Batch 13 r5):** Playwright all-habits celebration + orbit/card classes; review stat press; structural Batch 13 r5 selectors.
- **QA (Batch 13 r6):** Playwright global **M** shortcut, long-press edit, review header open press; structural Batch 13 r6 selectors.
- **QA (Batch 13 r7):** Playwright review scatter jump chip press; structural Batch 13 r7 selectors + Mac menu **view_ledger** mapping.
- **QA (Batch 13 r8):** Playwright sidebar nav press + ledger category chip press; structural Batch 13 r8 selectors.
- **QA (Batch 13 r9):** Playwright Today spending press + ledger chart/heat press; structural Batch 13 r9 selectors.
- **Polish (Batch 12 r10 · final):** Overnight Batch 12 closed with release screenshot set `capture-batch12-round10.mjs` (Today→Money day filter, Review→Money month, filtered list strip, de 390 / Mac shell **Money**); **407** unit + **56** browser tests at gate.
- **Polish (Batch 12 r9):** **Review** monthly **Money** summary — tap **Spending**, **Income**, or **Net** (or **Open Money**) to open **Money** on the same review month (clears day/category filters; month summary retarget animation).
- **QA (Batch 12 r9):** Structural tests for `openToMonth` / `openLedgerForReviewMonth`; Playwright Review stat → Money month (WebKit).
- **Polish (Batch 12 r8):** **Today** **Spending today** card — tap the day amount or **Open Money** to open **Money** with that planning day pre-filtered (heatmap selection + date chip; transaction list scroll spotlight).
- **QA (Batch 12 r8):** Structural tests for `openToDay`; Playwright Today amount → Money day filter (Chromium).
- **Polish (Batch 12 r7):** **Money** filtered list subtotal shows **Income** and **Expenses** separately when the filtered set mixes both, then **Net**; **Escape** clears active list filters (search/day/category) when no popover is open (still clears from the search field).
- **QA (Batch 12 r7):** Unit test for mixed-day `summarizeTransactions`; Playwright mixed-day split strip + Escape clears day filter (WebKit 390).
- **Polish (Batch 12 r6):** **Money** filtered **Transactions** list shows an entry count and net total strip; **Clear all filters** appears when two or more filters are active (search, day, category); day+category empty combo has a dedicated empty state.
- **QA (Batch 12 r6):** Unit test for `summarizeTransactions`; Playwright day+category filters → subtotal or combo empty → clear all.
- **Polish (Batch 12 r5):** **Money** donut/treemap segments filter the **Transactions** list (keyboard + clearable category chip); empty category filter shows **Clear category filter**.
- **QA (Batch 12 r5):** Unit test for category-scoped `filterTransactions`; Playwright donut segment → list filter.
- **Polish (Batch 12 r4):** **Money** transaction list, budget, and recurring sections use hairline empty art with primary CTAs (**Start typing**, **Set budget**, **Add recurring**); search/day filter empties reuse the search hairline with **Clear search** when needed.
- **QA (Batch 12 r4):** Playwright **Money** month-empty CTA focuses quick entry; budget empty opens popover.
- **Polish (Batch 12 r3):** **Money** **This month’s correlations** shows the same three-step empty checklist as **Review** when the month has spending but not enough mood/habit days for mini scatter charts (pills jump to **Today**, **Habits**, or **Money**).
- **QA (Batch 12 r3):** Playwright **Money** wellness scatter empty checklist (WebKit 390).
- **Polish (Batch 12 r2):** **Money** daily spend heatmap cells are tappable (keyboard + screen reader) to filter the transaction list for that day, with a clearable date chip; wellness mini scatter charts reuse Review dot tooltips and arrow-key navigation.
- **QA (Batch 12 r2):** Unit test for day-scoped `filterTransactions`; Playwright heatmap day filter + wellness scatter tooltip.
- **Polish (Batch 12 r1):** **Money** page shows side-by-side **mood × spend** and **habit × spend** mini scatter charts for the viewed month, with links that open the matching scatter in **Review** (shared `buildLedgerMonthDailyRows` with the review Money panel).
- **QA (Batch 12 r1):** Playwright **Money** wellness insights → **Review** habit scatter spotlight.
- **QA (Batch 11 r4):** Offline PWA browser test (cached ledger scripts + Money view while offline); fakecloud preview flow opens **Money** and asserts month summary + category viz.
- **QA (Batch 11 r5):** Mac shell + fakecloud online demo opens **Money** with cloud-synced demo rows (WebKit).
- **QA (Batch 11 r6):** Mac shell fakecloud **Money** asserts **← / N** shortcuts and native menu month step (`date:next`).
- **QA (Batch 11 r7):** Mac menu **`date:prev`** month step on fakecloud **Money**; Today habit×spend hint link scrolls to habit-vs-spend scatter in **Review**.
- **QA (Batch 11 r8):** Mac shell **`date:prev` / `date:next`** on **Review** and **Week**; journal timeline mood×spend insight link opens mood scatter.
- **Polish (Batch 11 r9):** **Week** page header shows the rolling **30-day habit × spend** chip on the current week (links to habit scatter in **Review** with spotlight); Today habit insight link uses the same scatter spotlight.
- **QA (Batch 11 r9):** Playwright **Week** habit×spend insight → `#review-scatter-habit`.
- **QA (Batch 11 r10 · final):** Release screenshot set `capture-batch11-round10.mjs` (Today / 记账 / 时间轴 / 复盘 / 本周 / Mac shell **Money**); overnight Batch 11 closed at **394** unit + **45** browser tests.

### Changed

- **Owner feedback (2026-11-03):** Today **Spending today** amount opens a quick-entry sheet (full stats on **Money**); transaction list **day groups FLIP** when expanding another day; `LifeLedgerInteraction.captureFlip` + `pressBump`; monthly **Subscriptions** empty hairline + **Add subscription** CTA.
- Mood-vs-spend logic lives in testable `ledger-core.js` helpers; quick-entry field is not wrapped in `<label>` (Add stays outside; WebKit-safe pickers elsewhere).
- **Money desktop shortcuts:** **N** quick entry, **/** search, **← / →** month (Mac menu month step includes Money).
- Timeline calendar photo skeleton; mobile ledger keypad clearance; week insight pulse; README EN/ZH/DE showcase adds Money (`08-ledger-v21`) desktop/mobile rows; `.overnight/CSS-LAYERS.md` documents CSS slices.
- Release metadata, PWA cache, and asset `?v=` markers aligned to **2.1.0** / Mac **3.1.0**.
- **Today — Spending today:** when today has expenses, the card shows the largest category chip and an entry count in the caption; a **vs yesterday** line compares default-currency spend (+/−% or “about the same”); brand-new ledgers get a subtle € side marker on empty days; German recurring pills use occurrence wording (**offene Posten**).
- **Week — Insights:** fifth tile shows **week spending** (Mon–today for the selected week, reporting currency); tap opens **Money** on that week’s month; a caption compares the same weekday span to **last week** (+/−% or “about the same”). The **focus time** tile adds a caption for days with journal notes or mood reasons vs the same span **last week** (day count). The **completion rate** tile adds a caption comparing habit completion **percentage points** vs the same span **last week**.
- **Review — Money summary:** spending stat includes a caption comparing the same calendar days to **last month** (+/−% or “about the same”).
- **Spending compare copy:** increases cap at **+999%**; when the prior period baseline is under **€15**, captions show a **money delta** (e.g. demo coffee → rent reads **较昨日多 €947…** instead of +2000%).
- **Demo habits:** fictional sample data stores starter habit names in the active UI language (zh/de/en) while custom renames stay untouched.
- **Week insights:** switching workspace weeks rolls completion rate, spending, streak, and focus minutes (same motion as Today spending totals).
- **Journal / review empty states:** timeline feed uses **`ll-paint-host`** skeleton while photos load; feed / calendar list / review inspector empties get consistent **`ll-empty`** styling.
- **Journal filter / habits empty:** weekly/monthly feed filters no longer flash skeleton; daily filter keeps prior feed visible while photos reload; habit filter miss + review habit compare empty use **`ll-empty`** polish.
- **Today insights:** rolling 30-day **习惯完成度 × 支出** caption under foundations (link to Review); **心情 × 支出** caption under the mood card (link to Review mood scatter); daily journal filter adds **stale shimmer veil** and clears **`ll-paint-host--stale`** when photos finish.
- **Spending compare copy:** when the prior period baseline is **≥ €15** but spend rose by more than **500%**, captions show a **money delta** (e.g. €20 → €500 reads **较昨日多 480,00 €** instead of **+999%**).
- **Backup restore:** removed redundant explicit-language branch in `syncBackupPreferencesToRuntime` (same behaviour as cold start).
- **Long-range (Horizon):** empty phase and plan grids use hairline art, enter animation, and **Start your first phase** CTA; sidebar adds subtle dividers before Timeline and Money.
- **Habits library:** zero-habit empty state uses centered hairline art with **Add your first habit** CTA (filters and stats hidden until the first habit exists); filter/search miss shows horizontal **search-empty** quiet card; Today hero quote block gets a short copy stagger on enter (today only).
- **Timeline journal feed:** empty daily/weekly/monthly lists use polished hairline art with primary CTAs (**Write today's reflection**, **Open this week**, **Open monthly review**); month filter with no rows shows a quiet **search-empty** strip; Today card grid gets tighter gap rhythm and a light desktop hover lift (respects reduced motion).
- **Week & Review empty states:** empty weekly goals, blank weekly reflection, and long-term goals on the Week page use hairline art with **Add your first weekly goal**, **Start weekly reflection**, and **Add a long-term goal** CTAs; Review shows matching CTAs for empty habit scores, metrics, inspector table, and blank monthly reflection (**Add habits**, **Check in on Today**, **Start writing**).
- **Today widget library:** first visit to Today shows a dismissible hint above **Edit cards** (widget library shortcut); entering edit mode dismisses it. **Today — Edit cards:** tapping **Done** after reordering plays a short success pulse on the edit bar and **Edit cards** button (respects reduced motion). **Review — Money:** when the month has spending but scatter charts need more mood/habit/focus days, a quiet empty card points to **Log on Today** (fixed gate on negative `expenseMinor`). **Timeline — Calendar:** empty month shows hairline art with **Write today's reflection**; sidebar entry list adds the same CTA or a filter-miss quiet strip (unique CTA ids so calendar buttons work when the sidebar is hidden).
- **QA:** Playwright suite runs serially (`--test-concurrency=1`) with deconflicted static-server ports; **417** unit + **71** browser checks at release (Batch 13 r10 gate).
- **Journal — Timeline:** Daily feed description can show a mood×spending insight chip with a link to the mood scatter in **Review** (when data exists).
- **Today:** Habit×spend insight **Review** link scrolls to the habit-vs-spend scatter (mood hint already jumps to mood scatter).
- **Habits:** Selected habit streak calendar cells pop in with a short stagger (respects reduced motion).
- **Money:** Quick-entry submit button gets a brief success pop (respects reduced motion).
- **Review — Money:** scatter empty state shows a three-step checklist (mood / habits / spending) and a primary **Log on Today** CTA; checklist pills jump to **Today**, **Habits**, or **Money**.
- **Owner feedback (2026-11-03):** Money page recentred on daily entry and automatic week/month stats (donut only on main view); slim grouped transaction list; **⋯** menu for search/CSV/budgets/recurring; sidebar **Money** below Timeline (**⌘5** on Mac); keyword category inference with learned hints; monthly subscription auto-posting; Today onboarding hint card uses opaque surface.

### Fixed

- **PWA offline:** `ledger-core.js` / `ledger-ui.js` included in service worker network-first managed assets so offline installs load bookkeeping scripts from cache.
- **CSV import:** German bank amounts with dot decimals only (e.g. `12.50`) no longer inflate 100×; `formatMoney` no longer prints `-0,00 €` for negative zero.
- **Quick entry:** invalid parse sets `aria-invalid` on the input for screen readers (visual `is-error` unchanged).
- **Demo insights:** Active demo workspaces with ledger but without `meta.demo.insightAlign` re-align moods/habits/focus once on boot so Today mood×spending and habit×spending hints render without `demo-reset=1`.
- **Weekly recurring pending:** fixed templates stay on the due list until each ISO week in the calendar month has a matching entry (legacy rows without `recurringId` only clear their week); **Post all pending** books every past occurrence in the month for weekly cadence.
- **Recurring due counts:** Today pill, Money banner, and Review strip now count **unposted occurrences** (remaining weekly dates in the month), not just template rows.
- **Voice hints:** built-in habit names in voice context terms follow the active UI language via `displayHabitName`.
- **CSV:** semicolon tokenizer preserves empty cells (`;;`); skips `Buchungstag` header rows; quoted amounts and trailing-minus parsing; export uses active UI language for categories and explicit `currency` column.
- **Sync & backup:** Tencent/Cloudflare merge keeps local ledger when remote lacks it; conflict recovery merges ledger; export/import v3 round-trip and budget dedupe by `(month, categoryId)`.
- **Money UI:** default-currency-only summaries; edit invalid amount surfaces error; popovers dismiss on backdrop/Escape; swipe-delete ignores vertical scroll; category repair for localized default names; donut/treemap counts default currency only.
- **Review:** habit score inspector visible on unified monthly page; hidden `#inspectorReviewTable` skips DOM work when collapsed; `is-entering` stagger attaches to view roots (Today/Timeline/Review/Long-range).
- **Today:** focus tab reachable again; spending card TDZ when ledger empty; language preference on first paint; cloud first-pull re-uploads layout/profile when needed.
- **Spending compare captions:** Today / Week / Review temporal spend hints (vs yesterday, last week, last month) compute ±% against the **previous** period baseline, so large drops no longer show inflated percentages (e.g. €100 → €10 reads **−90%**, not −900%).
- **QA:** Playwright suites use dedicated ports **5271–5275** (no parallel flake); deploy test writes manifests to temp dir.
- **Assets:** `pages-polish.css` / `pages-art.js` wired in shell; cascade order keeps consolidated polish winning.
- **`spend-compare-mac-shell.browser.test.mjs`:** locks Today **amount caption** when yesterday’s baseline is under €15, Mac shell **Week / Review / Today** spend hints without four-digit +% inflation (Today includes demo **habit + mood** insight lines), and **Week insights** metric roll when changing workspace week.
- **`fakecloud-preview-ledger.browser.test.mjs`:** after demo cloud sync, **本周** spend hint stays readable (no four-digit +%); **复盘** `#reviewLedgerSpendHint` same check.
- **`journal-feed-paint.browser.test.mjs`:** timeline feed paint host reaches **ready** without leaving skeleton markup.
- **`journal-feed-filter.browser.test.mjs`:** weekly timeline month filter stays **ready** without feed skeleton; daily filter clears **stale** veil when ready.
- **`today-habit-spend-hint.test.mjs`:** Today foundations habit × spend insight wiring + journal stale veil cleanup.
- **`today-habit-spend-hint.browser.test.mjs`:** demo Today **habit + mood** spend hints visible and review links work (Chromium + WebKit).
- **`fakecloud-online.browser.test.mjs`:** clears storage and waits for **cloud** save mode before asserting conflict UI stays hidden (parallel suite stability).
- **Review — Money scatter empty:** empty-state gate used `expenseMinor > 0` but expenses are negative minor units; corrected to **`expenseMinor < 0`** so the CTA appears when data is thin.
- **Timeline — Calendar CTA:** calendar and sidebar empty buttons no longer share one `id`; calendar **Write today's reflection** works when the sidebar is hidden.
- **Suite size:** `npm test` **389** unit checks; `npm run test:browser` **39** Playwright cases (Chromium + WebKit, serial **529x** ports).
## [2.0.12] - 2026-11-15

Life Ledger for Mac 3.0.6. The web app is unchanged apart from the version number.

### Fixed

- **Mac 3.0.6 — traffic lights and the collapsed sidebar.** The window buttons stay where macOS puts them; the collapsed rail is a little wider on the Mac so the three buttons sit centred inside it above the logo instead of hanging over its edge. The expanded sidebar keeps them in its top-left corner.

## [2.0.11] - 2026-11-15

Web 2.0.11 and Life Ledger for Mac 3.0.5.

### Changed

- **First-run Today layout** is the owner's own arrangement: the habits strip, a small photo and the rhythm card beside the day plan, the month calendar and tools, and a wide photo wall. Weather, focus, frequency and heatmap wait in the widget library. Saved layouts are untouched.
- **Timeline opens on Daily.** Days with only a mood (no words, no photo) no longer appear in the daily timeline.

### Fixed

- **Monthly review stays empty until you write one.** Old builds wrote machine drafts (facts, habit lists, and copied week reviews) into the monthly review. Those drafts are no longer shown in Review or in the monthly timeline; reviews you wrote yourself are unchanged and nothing is deleted.
- **Photo library shows every month**, not only the current one; earlier photos were hidden.
- **Timeline mood icons in dark mode** use the mood colours instead of rendering solid black.
- **Mac window:** the traffic lights sit evenly inside the sidebar card, lined up with the logo.

### Added

- **Day photos:** paste a copied photo with ⌘V in the mood note; drag a photo to choose what it shows, and switch between filling the frame and showing the whole photo. The framing is used in the timeline and day details too.

## [2.0.10] - 2026-11-02

Web 2.0.10 and Life Ledger for Mac 3.0.4.

### Fixed

- **Habit accent colour can be changed again.** The colour swatches and the icon picker sat inside a `<label>`. Apple WebKit (Safari and the Mac app) forwards a click inside a label to the label's first button once the clicked swatch has been re-drawn, so every choice snapped back to the first colour. The pickers are now plain groups (`role="group"`, still named by their caption). Also affects the colour choice in the **New habit** dialog.
- **Icon picker is readable.** The icon panel was translucent and the next form section painted over it, so labels, colours and the tracking switch showed through the icons and caught clicks. Pickers are now opaque, and an open picker lifts its section above the ones below.

## [2.0.9] - 2026-11-02

Life Ledger for Mac 3.0.3 (web unchanged apart from the version).

### Fixed

- **Mac app signature covers the whole app.** Release builds only signed the program file, not the app bundle around it; macOS can then call a browser-downloaded copy "damaged" instead of offering **Open Anyway**. The bundle is now ad-hoc signed as a whole (`signingIdentity: "-"`). This is also the first version delivered through the in-app update.

## [2.0.8] - 2026-11-02

Web 2.0.8 and Life Ledger for Mac 3.0.2.

### Added

- **Mac app: in-app updates.** The app checks for a new version at launch and once a day, and from **Life Ledger → Check for Updates…** or **Settings → Check for updates**. A native sheet shows what is new and asks before anything happens (**Update and Restart** / **Later**); records are not touched. Updates are verified with the app's own update signature (not Apple signing), served from the `mac-updates` release.

## [2.0.7] - 2026-11-02

Web 2.0.7 and Life Ledger for Mac 3.0.1. Audit remediation from PR #13, plus two fixes found while reviewing it.

### Added

- Authenticated `GET /api/version` release metadata, canonical release constants, guarded Cloudflare deploy tooling (`deploy:preflight`, `deploy:cloudflare -- --confirm`, `deploy:verify`, `deploy:rollback-command`), and English/Chinese operator runbooks under `docs/cloudflare-release-runbook*.md`.
- Safer offline PWA shell caching (API/Access bypass, no forced reload on service-worker activation, demo/hairline/HEIC assets pre-cached) and a separate `npm run desktop:icons` command so `desktop:prepare` no longer regenerates Tauri icons on every run.
- Backup schema v3 for approved non-secret preferences, safe full-restore/undo behavior, and native `.llmedia` binary import/export for the local macOS edition.
- D1 state revisions with compare-and-swap writes, recoverable conflict snapshots, and a storage-failure safety block that prevents silent cloud overwrites.

### Changed

- Removed unused `@tauri-apps/api` devDependency; the desktop shell uses the injected `window.__TAURI__` bridge and `@tauri-apps/cli` for builds only.
- Cloud clients now complete a successful first pull before any ordinary upload; reconnects and failed uploads must pull again before retrying.
- Synced names and avatars now use their own update timestamp instead of inheriting unrelated workspace timestamps.

### Fixed

- Unified both habit deletion entry points behind one confirmation flow and added a one-shot Undo that restores the original habit position and exact historical completion arrays.
- Kept native backup permissions restricted to the local Tauri window, preserved the connected desktop OAuth return marker, and aligned macOS workflow artifact paths with the actual `Life Ledger.app` bundle.
- Corrected habit accent-color rendering in the macOS webview by applying literal catalog colors and emitting the expected input/change events.
- Cloud edition: a browser that already had a custom Today layout, weather city or profile uploads them again after the first pull (the new first-pull gate had kept them local).
- Cloud edition: a full backup restore and its Undo keep the photo wall; backups do not contain wall media, so the wall used to empty on every device.

## [2.0.6] - 2026-10-28

### Fixed

- **Cloud edition: photo wall photos and videos now sync across devices.** They are stored privately in your own Cloudflare R2 (the same bucket and limits as day photos); the order and the chosen focus point travel with your records. The first browser that opens 2.0.6 with photos on its wall brings them to the cloud. Wall settings (auto-play, fill or fit) sync too.
- **Weather city:** the forecast for the synced city is loaded even when the weather card is hidden, so the header chip shows the same city on every device.
- Coming back to the app window (not only the browser tab) picks up changes from other devices.
## [2.0.5] - 2026-10-28

### Fixed

- **Cloud edition: the Today layout and the weather city now sync across devices.** Card order, sizes and hidden cards, the weather city, the heatmap colours, the habit shown in the frequency card, the page order and the calendar view travel with your records, so the browser, the phone and the Mac app look the same. Coming back to the window picks up changes made on another device. The first browser to open after the update shares the choices you already made; theme, font and language stay per device. The local edition is unchanged.
- The weather chart no longer throws an error while it switches to another city.

## [2.0.4] - 2026-10-28

### Added

- **Settings → Data → Switch to sync mode / Switch to local mode.** In the browser it opens your own deployment (or the local edition) and offers a backup first; in the Mac app it brings back the start window.
- The app version is shown at the bottom of Settings (in the Mac app also the app version).

### Changed

- **Reviews are only what you write.** Removed "Write review" on the week page, "Start guided review" on Insights and the generated review template. Day, week and month stay separate: the week timeline shows only your weekly reflection, the month only your monthly reflection. Old generated drafts are kept in backups, just no longer shown.
- The monthly reflection box is taller and grows with your text, with no inner scroll bar or resize grip.
- Every dropdown (timeline month, Insights week/month, long-range phase, the Mac launcher language) now uses the same glass pill as the language and date controls on Today.
- Settings → Data now holds both **Import & export** and **Install as app**. The sidebar footer shows only your photo and name.
- "D1 cloud sync" now reads "Cloud sync".
- **Profile photo framing:** drag the photo to move it and use the slider (or scroll) to zoom, like the photo wall. The whole photo is kept, not a fixed square crop.
- **Online edition:** name and photo sync with your records, so every device shows the same. The local edition keeps them on the device.

### Mac app 3.0.0

- **Sync edition:** connect your own deployment and sign in with an email code (Cloudflare Access). Records, photos, name and profile photo are the same on the Mac, in the browser and on the phone. New **File → Sign Out of Cloud**; the start window links to a setup guide ([English](docs/macos-cloud.md), [中文](docs/macos-cloud.zh-CN.md)).
- **Settings → Switch mode** and **File → Switch Workspace…** go back to the start window to choose this Mac or your cloud.
- Backups and photo exports from the cloud window are saved to **Downloads**; the cloud window identifies as Safari so Cloudflare's and Google's sign-in pages work.
- App commands are granted per window: the cloud page can only use native confirm/alert sheets, the menu language and the mode switch, never the file dialogs.
- The start window shows the app version and uses the same glass language picker as the app.

### Fixed

- The weather card's time is now the chosen city's live local time, not the computer's. The "now" line moves on its own.

## [2.0.3] - 2026-10-27

### Added

- Photo memories in the local web edition and the Mac app: up to three photos a day, kept on the device only (never uploaded), shown in the calendar, timeline and photo card, and included in monthly `.llmedia` backups. **Clear local data** removes them.

### Changed

- Import & export moved into **Settings → Data**; the sidebar icon is gone.
- Review: the week picker names the whole Monday–Sunday week the numbers cover, sits on one line with the Week/Month switch, and every remaining dropdown has the same flat style as Settings.
- The monthly reflection uses the full card width and grows with its text instead of scrolling inside a small box.
- The mood reason field is taller.

### Fixed

- The sidebar stays in the window while you scroll on Week, Horizon, Timeline, Review and Habits; it used to scroll away and leave an empty column. Switching pages opens the new page at its top.

## [2.0.2] - 2026-10-27

### Changed

- Today's mood card drops the seven-day strip; the title stays where it was, the three choices sit in the freed space and still ask for a reason.
- The daily review card is review only (Focus keeps its own card); it no longer pages sideways, comes in medium, large and full-row sizes, has dictation, and opens in a larger window.
- The sidebar quote is light text on the dark sidebar in both themes.
- Week page: weekly review and weekly goals sit side by side at the top.
- Year, month and language pickers look the same in Safari and Chrome.
- Every card now responds to the pointer: the Today calendar, the Today header card and the three Habits summary cards lift like the others; habit filters, Timeline view switches and Review's detailed metrics show a hover state.

### Added

- Settings → Quotes: automatic, or your own list (one stays, several rotate daily).
- Settings → Page order for Today, Week, Horizon, Timeline and Review.
- Weather shows a default city until one is chosen: Berlin for Germany, London for the UK, Beijing for Chinese.

### Fixed

- The sidebar name and photo can be edited again (click your name). The editor was lost in a rollback on 2026-10-18; name and photo stay on this device only.

### Changed

- Replaced the local sample's personal-looking German-study storyline and occupation label with three culturally distinct fictional everyday calendars for Simplified Chinese, British English, and German.

### Documentation

- Clarified that the complete Cloudflare edition includes a private R2 photo bucket and that first-time R2 activation creates a pay-as-you-go subscription even when current usage remains inside the included allowances.
- Added copy-ready English and Chinese Codex deployment prompts that inventory and reuse existing resources, separate core/R2/Google setup into evidence gates, and require same-tab OAuth plus API and D1 verification before reporting success.
- Distinguished first-time R2 activation from an existing deployment and required agents to list and reuse an existing photo bucket instead of attempting to create a duplicate.
- Added a German deployment-agent runbook, linked all three languages from every README, and routed repository-aware agents to the correct guide. The runbooks now provision D1 and R2 before the first complete deployment instead of attempting an impossible binding order.

## [2.0.1] - 2026-10-24

### Fixed

- Browsers that had used 1.x froze on the first 2.0 visit: the new service worker waited for a page reload that could only start after it finished activating. Pages now reload onto the new release after activation.
- The local edition shows the three-month sample to every visitor again, as intended for 2.0. Records a visitor made earlier in that browser are kept in a backup and can be brought back with **Settings → Restore earlier records**.

## [2.0.0] - 2026-10-24

### Added

- Today card workspace: weather, mood, daily foundations, habit heatmap, focus, recent rhythm, month, photo wall, day calendar and more as cards with **Edit cards** (add, remove, drag, resize, configure) and a card library; layouts are saved.
- Local edition opens with a deterministic three-month fictional sample (habits, mood, notes, weekly and monthly reviews, long-term plans, bundled illustrative photos); **Settings → Clear local data** and **Load sample data**.
- `docs/DESIGN.md` design family for cards and pages.

### Changed

- Redesigned Week, Horizon, Timeline, Review and Habit settings in one design family with shared motion; monthly review lives only in Review.
- Appearance and font moved into Settings; Apple system fonts by default.
- Language switching updates every page, dialog, menu option, accessibility label and the sample data immediately.
- One asset version (`?v=2.0.0`) for every script and stylesheet and a matching service-worker cache, so installed PWAs update cleanly.

### Safety

- Existing local records are never replaced automatically; only empty workspaces and older sample data are refreshed. Sample data and clearing controls never run in the cloud edition.

## [1.3.0] - 2026-09-26

### Added

- Added a first macOS Tauri v2 desktop MVP shell with a localized launcher that separates **Local on this Mac** from **Connected cloud** and keeps remote windows outside local IPC permissions.
- Added native macOS JSON backup save/open dialogs for the local desktop window as a progressive enhancement, while preserving browser/PWA download and file-input behavior unchanged.
- Added desktop build scripts (`desktop:prepare`, `desktop:dev`, `desktop:check`, `desktop:build`), Tauri capability checks, cloud URL validation tests, and desktop documentation.

### Security and compatibility

- Restricted connected cloud windows to normal HTTPS URLs (plus localhost development) and kept them outside the native IPC capability list.
- Limited native JSON imports to 10 MiB and preserved the existing validated backup preview and restore flow.
- Added a GitHub-hosted Apple Silicon verification workflow that tests and builds unsigned `.app` and `.dmg` artifacts without using a contributor's Mac.

## [1.2.1] - 2026-09-20

### Improved

- Improved Quick record with higher-fidelity capture, a real microphone-level meter, and a quiet-input warning in English, Simplified Chinese, and German.
- Added bounded personal vocabulary context from active habits, focus topics, weekly goals, and active long-term items to improve recognition of specific activities and project names.
- Made AI cleanup preserve concrete terms and correct likely speech-recognition errors only when the surrounding context is strong, without adding another inference call or storing audio.

### Documentation and community

- Reworked the English, Simplified Chinese, and German README introductions around a concise product promise, an immediate product preview, and clear paths to try or contribute.
- Added current Timeline desktop and mobile product images in English, Simplified Chinese, and German, plus a maintenance check that keeps this visible feature represented in every showcase.
- Opened public roadmap issues for cross-platform apps, deterministic PDF reports, privacy-preserving AI, editable AI report drafts, frontend modularization, and accessibility checks.
- Added GitHub Discussions, support guidance, a pull request template, and contributor routing for early ideas, self-hosting questions, and scoped implementation work.

### Fixed

- Removed the duplicate Timeline heading and localized the singular one-photo summary in all three interface languages.

## [1.2.0] - 2026-09-03

### Added

- Read-only Google Calendar context inside the daily workspace, including calendar selection, recurring-event filtering, and support for connecting up to two Google accounts.
- Mood-colored month cells with an optional habit-completion heatmap and compact calendar-event counts.
- Private Cloudflare R2 photo memories inside the mood flow, limited to three compressed photos per day.
- A chronological Timeline that combines mood, mood reasons, journal context, and photo memories.
- Compact long-term items in the desktop sidebar without introducing a second source of truth.
- Portable monthly `.llmedia` export and idempotent restore for records and compressed photos.

### Changed

- Reworked Today into a calmer daily workspace where schedule and reflection share an equal layout.
- Moved Focus into the Daily Reflection carousel so the primary page stays focused when the timer is not in use.
- Linked the Today workspace to the selected calendar date: hero progress, mood, habits, schedule, and reflection now move together.
- Removed the redundant flexible-goals panel and excluded retired daily goals from review evidence.
- Updated all three README languages with Google Calendar, photo-memory, Timeline, and backup guidance.

### Privacy and safety

- Photos are re-encoded in the browser, never published through an R2 public URL, and remain behind the existing Cloudflare Access identity.
- Media metadata and objects stay outside the whole-state JSON payload; local-only and CloudBase editions do not expose photo upload.
- Deployment-wide storage and monthly R2-operation ceilings keep application traffic well below the published Standard free allowances.
- Google Calendar access is read-only; credentials remain server-side and calendar events are not treated as completed habits or goals.

### Fixed

- Made macOS Photos-library selection resilient to temporary and zero-byte picker files while avoiding unnecessary HEIC conversion.
- Added native decoding and a bundled fallback for HEIC/HEIF, with format verification, JPEG fallback, and progressive resizing before upload.
- Improved photo errors for incomplete iCloud downloads, expired sessions, network failures, and temporary storage failures.
- Added responsive one-, two-, and three-photo Timeline compositions so portrait images no longer render as narrow strips.
- Made the mood-and-photo dialog scroll correctly in Android Firefox without forcing the mobile keyboard open.
- Kept Quick record visible in the reflection carousel and available for today and past entries while future dates remain locked.
- Replaced crowded event-dot clusters with one compact calendar/count badge.

## [1.1.0] - 2026-08-22

### Added

- A polished **Quick record** entry inside Daily Reflection for self-hosted Cloudflare deployments.
- Browser recording with pause, cancel, a ten-minute maximum, and responsive mobile/desktop states.
- Cloudflare Workers AI transcription followed by multilingual AI refinement into an editable daily-reflection draft.
- Original-transcript review, explicit confirmation, and append-only journal saving so existing reflections are never silently overwritten.
- Per-account limits of three requests and 20 recorded minutes per UTC day to keep personal free-tier usage predictable.

### Privacy and safety

- Raw audio is processed transiently and never stored in local state, D1, synchronization payloads, backups, or logs.
- The voice endpoint remains protected by the existing Cloudflare Access identity and is unavailable in local-only and CloudBase editions.
- Microphone permission is restricted to the app's own origin.
- Voice processing errors leave the existing journal unchanged and preserve a retry path whenever the in-memory recording is still available.

## [1.0.0] - 2026-08-20

Life Ledger 1.0 is the first stable release. It keeps the complete local-only experience free of accounts and central storage while preserving optional self-hosted synchronization.

### Added

- A zero-setup, HTTPS local-only PWA publishing path for GitHub Pages.
- Versioned JSON backups with validation, preview, complete restore, partial merge, earlier-export compatibility, and an undo safety copy.
- Best-effort persistent browser storage requests after local saves.
- English, Simplified Chinese, and German desktop/mobile product showcases.
- Tencent CloudBase deployment for mainland China, including email OTP authentication, creator-only document synchronization, maintained CLI configuration, and bilingual setup/cost documentation.
- A reproducible CloudBase build and one-command CLI deployment path that never includes browser-local demo data.
- A local-first focus timer with named topics, daily totals, weekly summaries, and a monthly heatmap.
- Flexible checklist or measured habits, effective-dated goal versions, optional notes, reliable ordering, and a paged mobile carousel.
- A structured product roadmap for printable reports, optional AI-assisted reflection, voice check-ins, photos, and contextual data.

### Fixed

- PWA upgrades now fetch core UI files network-first and use versioned asset URLs, preventing a new backup button from being paired with an older cached script.
- Mobile backup and restore now uses the same compact control rhythm and line-icon language as reminders and installation.
- Static HTTPS hosts no longer assume a Cloudflare API exists; deployment mode is now explicit.
- Blob download URLs remain available long enough for Safari and installed PWAs to save exports reliably.
- Simplified Chinese day-strip labels now use clear weekday abbreviations such as `周二` instead of truncating every label to `星`.
- Mobile bottom navigation now stays aligned to a stable safe-area inset while the page scrolls.
- Habit schedules and selected times now remain consistent between Today and Habit Settings.

### Compatibility notes

- Existing local and synchronized records continue to load without migration.
- JSON exports from earlier beta releases remain supported by the restore flow.
- Concurrent offline edits currently use latest-write-wins synchronization.
- Reminder delivery continues to depend on operating-system and browser PWA support.

## [0.1.0-beta.1] - 2026-08-12

### Added

- Daily habits, goals, mood, journal, and event notes.
- Weekly planning, outputs, and review archive.
- Monthly review, habit comparison dashboard, and trend charts.
- English, Simplified Chinese, and German interfaces.
- Light, dark, and system themes.
- Installable PWA, reminders while supported, and scoped JSON export.
- Optional self-hosted synchronization with Cloudflare Workers, Access, and D1.
- One-click Cloudflare deployment configuration.
- Zero-configuration local use by opening `public/index.html` directly.

### Known beta limitations

- Concurrent offline edits use latest-write-wins synchronization.
- Browser notification reliability depends on operating-system and browser PWA support.
