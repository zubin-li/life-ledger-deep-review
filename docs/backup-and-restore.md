# Backup and restore

Life Ledger saves local-only records automatically in the current browser profile. A complete backup lets you move those records to another phone, computer, browser, or installed PWA without creating an account.

## Create a complete backup

1. Open **Backup & restore** from the Personal Ledger area.
2. Keep **All history** selected.
3. Choose **Export backup**.
4. Save the `.json` file somewhere private and durable.

The file contains habits and their historical versions, check-ins, moods, journals, daily goals, weekly goals and outputs, and monthly reflections. All history also includes the ledger and any imported Insights card data. Keep the source files for Insights separately. Photos need their own monthly `.llmedia` exports (see below). It is readable JSON for portability, so anyone who receives the file can read its contents. Do not attach it to public issues or store it in an unencrypted public folder.

Day, week, and month exports remain available for analysis or selective transfer. They are partial backups rather than a complete replacement for your history.

### Back up photo memories

Photo memories are kept in your private R2 bucket in the Cloudflare edition, and on the device itself in the local web edition and the Mac app (they never leave it). Choose **One month**, enable **Include photos**, and export a `.llmedia` file. It contains that month's normal records plus the already-compressed private photos. Repeat for each month that contains photos; the ordinary **All history** JSON remains the complete backup for non-media records.

Keep `.llmedia` files private. They are portable and intentionally readable by Life Ledger without a cloud-account dependency.

## Restore on another device

1. Open Life Ledger on the new device. If you plan to install it as a PWA, install it first and then open the installed app.
2. Open **Backup & restore** and choose **Choose backup file**.
3. Select the Life Ledger `.json` file.
4. Check the preview: backup type, number of habits, recorded days, and export time.
5. Choose **Restore this backup** and confirm.

A complete backup replaces the records in the current browser. A day, week, or month backup merges its records into the current history. In the ledger it only adds the missing entries, with the accounts and categories they need; it brings back no budgets, fixed items or ledger settings (a device without a ledger of its own takes all but the fixed items from the file). Before either operation, Life Ledger keeps the previous state as a safety copy in the same browser; **Undo last restore** restores it. It asks first: changes made since the restore that you can see on this device are undone too, except a name or photo you changed since then. Restoring, undoing and clearing load the page again when they are done.

In a synced edition a restore waits for a running sync and is not carried out when the sync does not end within ten seconds. The Mac app's cloud window also needs its server for it.

The importer validates the structure before changing anything and accepts both the current versioned backup format and JSON files exported by earlier beta releases. Files larger than 50 MB are rejected in the browser as a safety limit.

For a `.llmedia` restore, use the same Import tab. Life Ledger restores the month's records and then puts the compressed photos back: into your own private R2 bucket in a Cloudflare deployment, or onto the device in the local editions. Re-importing the same media backup is idempotent and does not duplicate photos. A `.llmedia` file has no size limit. The Mac app's local workspace writes and reads it in small pieces; the browser editions and the Mac app's cloud window assemble an export in memory, so a very large one needs that much free memory. Mac app 3.3.10 and earlier reject media bundles larger than 160 MB.

When the disk is full, the Mac app says so and leaves the file you were replacing as it was (replacing a backup needs free space for the new file next to the old one). If the app is force-quit or the power fails during a save, a hidden `.life-ledger-backup-*.tmp` file can stay beside it; it is safe to delete.

## What local-only means

- Records are separate for each device, browser, and browser profile.
- Opening the same URL on a phone and a computer does not synchronize them.
- Clearing site data, using private browsing, or losing the device can remove local records.
- Life Ledger asks supported browsers for persistent storage, but the browser makes the final decision.
- Keep more than one dated complete backup for important long-term records.

For live cross-device synchronization, deploy Life Ledger to your own Cloudflare or CloudBase account instead. Local backup and restore remains available in those deployments as an additional safeguard.

Photo/video walls are excluded from both backup formats. **Clear this device** keeps your photos: day photos, photo walls and insight originals. In a synced edition it only clears this device: the cloud copy comes back with the next sync, changes not uploaded yet are lost. External site-data removal, device loss and browser profile removal still lose unexported wall media. Consecutive restores stop while an undo point exists. Undo archives post-restore edits locally in the same write as the replacement; when that write fails nothing changes. The five-snapshot archive is not included in portable backups and currently requires maintainer-assisted extraction before archive maintenance.
