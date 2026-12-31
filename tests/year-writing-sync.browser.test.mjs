// Timeline, Yearly: text from another device arriving while the box is being written in.
import assert from "node:assert/strict";
import { both, compose } from "./helpers/midnight-page.mjs";
import { FIELD, reviews, shown, kept, arrives, open, NOON } from "./helpers/year-page.mjs";

both("what arrives while writing is merged with the next character", NOON, async page => {
  await open(page, { 2026: "Before" });
  await arrives(page, "Before and theirs");
  assert.equal(await shown(page), "Before", "not under the cursor");
  await page.keyboard.type("!");
  assert.equal((await reviews(page))["2026"], "Before and theirs!");
});

both("what arrives while writing is shown after leaving the field", NOON, async page => {
  await open(page, { 2026: "Before" });
  await arrives(page, "All new");
  assert.deepEqual(await kept(page), [true, true, 6, 6]);
  await page.locator(FIELD).evaluate(field => field.blur());
  assert.equal(await shown(page), "All new");
});

both("what arrives in the middle of a word is merged when the word ends", NOON, async page => {
  await open(page, { 2026: "Before" });
  await compose(page, FIELD, [["start"], ["insert", " ni"]]);
  await arrives(page, "Theirs. Before");
  assert.equal(await shown(page), "Before ni");
  await compose(page, FIELD, [["end", " ni"]]);
  const text = (await reviews(page))["2026"];
  assert.ok(text.includes("Theirs") && text.includes(" ni"), text);
});
