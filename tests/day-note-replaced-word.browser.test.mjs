// A word that replaces saved text in the day note on Today and is interrupted by another day: the old day keeps what
// was saved. Web page and Mac shell, see the helper. All text is fictional.
import assert from "node:assert/strict";
import { TODAY, YESTERDAY, both, note, write } from "./helpers/day-note-page.mjs";

const TOMORROW = "2026-12-28";
const field = page => page.locator("#homeDayNote");
const select = (page, from, to = from) => field(page).evaluate((el, range) => el.setSelectionRange(...range), [from, to]);
const seed = async (page, text, day = TODAY) => {
  await page.evaluate(([day, text]) => { LifeLedgerData.update(data => { data.logs[day] = { completed: [], note: text }; }); LifeLedgerPage.renderAll(); }, [day, text]);
  await page.waitForTimeout(100);
};
const midnight = async page => {
  await page.clock.setFixedTime(new Date(`${TOMORROW}T00:00:30`));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
};
const menuBack = page => page.evaluate(() => LifeLedgerPage.shiftPlanningDay(-1));

// The word is open and in the field; another day comes; the input method reports the end all the same. WebKit drops the
// chosen characters then, Chromium puts them into the new day.
async function interrupt(page, ime, mac, { open, change = midnight, day = TOMORROW, there = "", kept }) {
  assert.equal(await field(page).inputValue(), open, "the word is in the field");
  const days = async () => [await note(page), await note(page, day) || "", await field(page).inputValue()];
  await change(page);
  await page.waitForTimeout(100);
  assert.deepEqual(await days(), [kept, there, there]);
  await ime.finish("新");
  await page.waitForTimeout(100);
  const after = mac ? there : `${there}新`;
  assert.deepEqual(await days(), [kept, after, after]);
}

both("all of the note is selected, a word begun, then midnight", async (page, ime, mac) => {
  await seed(page, "原来的内容");
  await select(page, 0, 5);
  await ime.begin("xin");
  await interrupt(page, ime, mac, { open: "xin", kept: "原来的内容" });
});

both("all of the note is selected, a word begun, then another day from the menu", async (page, ime, mac) => {
  await seed(page, "原来的内容");
  await seed(page, "昨天", YESTERDAY);
  await select(page, 0, 5);
  await ime.begin("xin");
  await interrupt(page, ime, mac, { open: "xin", change: menuBack, day: YESTERDAY, there: "昨天", kept: "原来的内容" });
});

both("the middle of the note is selected, a word begun, then midnight", async (page, ime, mac) => {
  await seed(page, "原来的内容");
  await select(page, 1, 4);
  await ime.begin("xin");
  await interrupt(page, ime, mac, { open: "原xin容", kept: "原来的内容" });
});

both("nothing is selected and the input method takes over a word that is there, then midnight", async (page, ime, mac) => {
  await seed(page, "很好，今天");
  await select(page, 5);
  await ime.begin("jin", [3, 5]);
  await interrupt(page, ime, mac, { open: "很好，jin", kept: "很好，今天" });
});

both("a finished word that replaced the selected note stays, also with the next word open at midnight", async (page, ime, mac) => {
  await seed(page, "原来的内容");
  await select(page, 0, 5);
  await write(ime, ["jiu", "旧"]);
  assert.equal(await note(page), "旧");
  await ime.begin("hen hao");
  await interrupt(page, ime, mac, { open: "旧hen hao", kept: "旧hen hao" });
});

both("text typed over the selected note without the input method stays, with a word open at midnight", async (page, ime, mac) => {
  await seed(page, "原来的内容");
  await select(page, 0, 5);
  await page.keyboard.type("ok");
  assert.equal(await note(page), "ok");
  await ime.begin("hen hao");
  await interrupt(page, ime, mac, { open: "okhen hao", kept: "okhen hao" });
});
