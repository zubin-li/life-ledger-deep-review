// "Clear this device" in Settings while the sample is there: the same table as in clear-sample-ends. Everything is
// fictional.
import assert from "node:assert/strict";
import { BLANK, LOCAL, OWN, clearDevice, ending, onDevice, onDeviceNowAndLater, same, sampleShown } from "./helpers/sample-ends.mjs";
import { DAY_FILE, assertKept, moveToLocalEdition, open, restoreFile } from "./helpers/sample-page.mjs";

for (const own of [false, true]) ending("behind the sample link it leads to a blank workspace that stays", async page => {
  await sampleShown(page, own);
  await clearDevice(page);
  same(await onDeviceNowAndLater(page), { ...BLANK, ...(own && OWN) }, "settings");
}, { own });

ending("in the local edition it also takes the sample's photos, and says so", async (page, { fill }) => {
  await moveToLocalEdition(page);
  await fill("");
  await open(page, LOCAL);
  const before = await onDevice(page);
  assert.deepEqual([before.sample, before.walls, before.ownShown], [true, "1,2,1", true], "a photo of the user's own keeps the sample at start");
  await assertKept(page);
  assert.match(await clearDevice(page), /Wall media .* will stay on this device\. The sample's own pictures are removed too\./);
  same(await onDeviceNowAndLater(page), { ...BLANK, ...OWN }, "settings");
}, { own: true });

ending("after a restore it also takes the sample's photos kept for Undo", async page => {
  await restoreFile(page, { ...DAY_FILE, scope: "all" });
  assert.equal((await onDevice(page)).stored, "1,2,1");
  assert.doesNotMatch(await clearDevice(page), /sample/);
  same(await onDeviceNowAndLater(page), { ...BLANK, ...OWN }, "settings");
}, { own: true });
