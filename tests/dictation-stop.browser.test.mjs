// #113: the microphone is on only while its stop button can be pressed.
import assert from "node:assert/strict";
import { both, openView } from "./helpers/midnight-page.mjs";

const scrollAway = async page => {
  await page.setViewportSize({ ...page.viewportSize(), height: 420 });
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  const box = await page.locator("#journalDictate").boundingBox();
  assert.ok(box.y > 420, "the button is out of the window");
};

// Situations in which it goes on, and in which it ends.
const goesOn = {
  "nothing": null,
  "scrolled away": scrollAway,
  "scrolled away upwards": async page => {
    await page.setViewportSize({ ...page.viewportSize(), height: 420 });
    await page.evaluate(() => {
      document.body.style.paddingBottom = "900px";
      scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    });
    const box = await page.locator("#journalDictate").boundingBox();
    assert.ok(box.y + box.height < 0, "the button is above the window");
  },
  "under the strip at the top": page => page.evaluate(() => {
    const y = document.querySelector("#journalDictate").getBoundingClientRect().y;
    document.body.style.paddingBottom = "900px";
    scrollBy({ top: y - 2, behavior: "instant" });
  }),
  "a message at the bottom": page => page.evaluate(() => {
    const toast = document.querySelector("#toast"), box = document.querySelector("#journalDictate").getBoundingClientRect();
    toast.classList.add("show");
    toast.style.cssText = `left:${box.x - 20}px;top:${box.y - 20}px;bottom:auto;transform:none;width:200px;height:100px`;
  }),
};
const ends = {
  "the focus tab": page => page.evaluate(() => LifeLedgerPage.setDailyToolPage("focus")),
  "the larger window": page => page.locator("#journalPopoutButton").click(),
  "Settings": page => page.locator("#settingsButton").click(),
  "Settings after scrolling away": async page => {
    await scrollAway(page);
    await page.evaluate(() => document.querySelector("#settingsButton").click());
  },
  "another page": page => openView(page, "week"),
  "the day drawer": async page => {
    await page.evaluate(() => LifeLedgerPage.openDrawer("2026-12-27"));
    await page.locator("#dayDrawer.open").waitFor();
  },
  "the quick ledger sheet": async page => {
    await page.evaluate(() => LifeLedgerTodayCards.show("spending"));
    await page.locator(".tw-card.tw-spending .tc-card-hit").click();
    await page.locator("#todayLedgerSheet.is-open").waitFor();
  },
  "another browser tab": page => page.evaluate(() => Object.defineProperty(document, "hidden", { value: true, configurable: true })),
  "the card taken off Today": async page => {
    await page.locator("#tcEditToggle").click();
    await page.locator('#todayView > [data-card="tools"] [data-tc="hide"]').click();
  },
};

const check = (situations, listeningAfter) => async page => {
  const listening = page.locator("#journalDictate.is-listening"), size = page.viewportSize();
  for (const [name, enter] of Object.entries(situations)) {
    await page.locator("#journalDictate").click();
    await listening.waitFor();
    await enter?.(page);
    await page.clock.fastForward(1000);
    assert.equal(await listening.count(), listeningAfter, name);
    await page.evaluate(() => {
      delete document.hidden;
      document.body.style.paddingBottom = "";
      document.querySelector("#toast").removeAttribute("style");
      document.querySelector("#toast").classList.remove("show");
      document.querySelector("#journalDictate.is-listening")?.click();
      document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
      document.querySelector("#dayDrawer.open #closeDrawer")?.click();
      document.querySelector("#todayLedgerSheet.is-open [data-tls-close]")?.click();
      LifeLedgerPage.setDailyToolPage("journal", { smooth: false });
    });
    await openView(page, "today");
    await page.setViewportSize(size);
  }
};
both("the dictation into the day note ends as soon as its stop button cannot be pressed", "2026-12-27T10:00:00", check(ends, 0));
both("the dictation goes on while its stop button is only scrolled away or behind a small bar", "2026-12-27T10:00:00", check(goesOn, 1));
