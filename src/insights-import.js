import * as insights from "../core/insights.js";

// Weekly screenshot-insights publisher (Mac cron → cloud). Merges one week into the signed-in
// user's synced state with the same rules the app uses (marks and deleted tombstones survive),
// then writes with compare-and-swap so a phone saving at the same moment is never overwritten.
// Images are uploaded first via PUT /api/wall/<id>; the body only carries their ids.

export async function importInsightsWeek(db, keyHash, body, { read, swap, now = Date.now() }) {
  const images = {};
  for (const item of Array.isArray(body?.items) ? body.items : []) {
    if (item && typeof item.id === "string") images[`${body.week}:${item.id}`] = item.images;
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await read(db, keyHash);
    if (current.status !== 200) return { status: 409, body: { error: "Open Life Ledger once in the cloud edition first", code: "NO_STATE" } };
    const payload = current.body.payload;
    // A delayed retry of an older run never replaces a newer import of the same week (M1-15).
    const sentAt = Number(body?.generatedAt || 0), storedAt = Number(payload?.insights?.weeks?.[body?.week]?.generatedAt || 0);
    if (sentAt && storedAt > sentAt) return { status: 200, body: { ok: true, week: body.week, skipped: "older" } };
    let result;
    try { result = insights.importInto(payload, body, now, images); }
    catch { return { status: 400, body: { error: "Invalid insights week", code: "INVALID_INSIGHTS" } }; }
    payload.meta = { ...(payload.meta || {}), updatedAt: now };
    const size = JSON.stringify(payload.insights).length;
    const written = await swap(db, keyHash, payload, now, current.body.revision);
    if (written.status === 200) return { status: 200, body: { ok: true, ...result, revision: written.body.revision, size } };
    if (written.status === 413) return { status: 413, body: { ...written.body, size } };
  }
  return { status: 409, body: { error: "Cloud state kept changing, try again", code: "STATE_BUSY" } };
}
