// #113: the microphone is on only while its stop button can be pressed.
import assert from "node:assert/strict";
import { both, openView } from "./helpers/midnight-page.mjs";

both("the dictation into the day note ends as soon as its stop button cannot be pressed, whatever is in the way", "2026-12-27T10:00:00", async page => {
  const listening = page.locator("#journalDictate.is-listening");
  const size = page.viewportSize();
  const scrollAway = async () => {
    await page.setViewportSize({ ...size, height: 420 });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const box = await page.locator("#journalDictate").boundingBox();
    assert.ok(box.y > 420, "the button is out of the window");
  };
  const ways = {
    "nothing": null,
    "scrolled away": scrollAway,
    "a message at the bottom": () => page.evaluate(() => {
      const toast = document.querySelector("#toast"), box = document.querySelector("#journalDictate").getBoundingClientRect();
      toast.classList.add("show");
      toast.style.cssText = `left:${box.x - 20}px;top:${box.y - 20}px;bottom:auto;transform:none;width:200px;height:100px`;
    }),
    "the focus tab": () => page.evaluate(() => LifeLedgerPage.setDailyToolPage("focus")),
    "the larger window": () => page.locator("#journalPopoutButton").click(),
    "Settings": () => page.locator("#settingsButton").click(),
    "Settings after scrolling away": async () => {
      await scrollAway();
      await page.evaluate(() => document.querySelector("#settingsButton").click());
    },
    "another page": () => openView(page, "week"),
    "the day drawer": async () => {
      await page.evaluate(() => LifeLedgerPage.openDrawer("2026-12-27"));
      await page.locator("#dayDrawer.open").waitFor();
    },
    "the quick ledger sheet": async () => {
      await page.evaluate(() => LifeLedgerTodayCards.show("spending"));
      await page.locator(".tw-card.tw-spending .tc-card-hit").click();
      await page.locator("#todayLedgerSheet.is-open").waitFor();
    },
    "another browser tab": () => page.evaluate(() => Object.defineProperty(document, "hidden", { value: true, configurable: true })),
    "the card taken off Today": async () => {
      await page.locator("#tcEditToggle").click();
      await page.locator('#todayView > [data-card="tools"] [data-tc="hide"]').click();
    },
  };
  const goesOn = ["nothing", "scrolled away", "a message at the bottom"];
  for (const [way, hide] of Object.entries(ways)) {
    await page.locator("#journalDictate").click();
    await listening.waitFor();
    await hide?.();
    await page.clock.fastForward(1000);
    assert.equal(await listening.count(), goesOn.includes(way) ? 1 : 0, way);
    if (goesOn.includes(way)) await page.evaluate(() => { document.querySelector("#toast").removeAttribute("style"); document.querySelector("#toast").classList.remove("show"); document.querySelector("#journalDictate").click(); });
    await page.evaluate(() => { delete document.hidden; document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close()); document.querySelector("#dayDrawer.open #closeDrawer")?.click(); document.querySelector("#todayLedgerSheet.is-open [data-tls-close]")?.click(); LifeLedgerPage.setDailyToolPage("journal", { smooth: false }); });
    await openView(page, "today");
    await page.setViewportSize(size);
  }
});
