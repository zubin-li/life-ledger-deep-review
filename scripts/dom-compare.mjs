// Loads the old and the new build side by side and compares the document after boot: same elements, same
// attributes, same text, same layout boxes for every element with an id. Usage: node dom-compare.mjs oldUrl newUrl
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const out = process.env.TMPDIR || "/tmp";

const [oldUrl, newUrl] = process.argv.slice(2);
const browser = await chromium.launch();
async function snapshot(url, view) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector("#todayView")?.classList.contains("active") && window.LifeLedgerUI, null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  if (view) {
    await page.click(`.nav-item[data-view="${view}"]`);
    await page.waitForTimeout(2500);
  }
  const data = await page.evaluate(() => {
    const walk = el => {
      const attrs = [...el.attributes].map(a => `${a.name}=${a.value}`).filter(a => !a.startsWith("style=")).sort().join(" ");
      const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue.replace(/\s+/g, " ").trim()).filter(Boolean).join("|");
      return `${el.tagName.toLowerCase()}[${attrs}]${text ? ` "${text}"` : ""}\n` + [...el.children].map(walk).join("");
    };
    const roots = [...document.body.children].flatMap(el => el.id === "app" ? [...el.children] : [el])
      .filter(el => el.tagName !== "SCRIPT" && el.tagName !== "TEMPLATE");
    const boxes = {};
    for (const el of document.querySelectorAll("[id]")) {
      const r = el.getBoundingClientRect();
      boxes[el.id] = [r.x, r.y, r.width, r.height].map(v => Math.round(v)).join(",");
    }
    return { dom: roots.map(walk).join(""), boxes };
  });
  const shot = `${out}/cmp-${url.includes(":8771") ? "old" : "new"}-${view || "today"}.png`;
  await page.screenshot({ path: shot });
  await context.close();
  return { ...data, errors, shot };
}
for (const view of [null, "week", "timeline", "review", "ledger", "habits", "longrange"]) {
  const a = await snapshot(oldUrl, view), b = await snapshot(newUrl, view);
  writeFileSync(`${out}/dom-old-${view || "today"}.txt`, a.dom);
  writeFileSync(`${out}/dom-new-${view || "today"}.txt`, b.dom);
  const la = a.dom.split("\n"), lb = b.dom.split("\n");
  let diffs = 0;
  for (let i = 0; i < Math.max(la.length, lb.length) && diffs < 6; i++) {
    if (la[i] !== lb[i]) { diffs++; console.log(`  [${view || "today"}] line ${i}\n    old: ${la[i]?.slice(0, 220)}\n    new: ${lb[i]?.slice(0, 220)}`); }
  }
  const boxDiffs = Object.keys(a.boxes).filter(id => a.boxes[id] !== b.boxes[id] && !(a.boxes[id] === "0,0,0,0" && b.boxes[id] === undefined));
  console.log(`${view || "today"}: dom lines ${la.length}/${lb.length}, differing lines ${la.filter((l, i) => l !== lb[i]).length}, box diffs ${boxDiffs.length} ${boxDiffs.slice(0, 8).map(id => `${id}:${a.boxes[id]}→${b.boxes[id]}`).join(" ")}`);
  if (a.errors.length || b.errors.length) console.log("  errors old:", a.errors.slice(0, 3), "new:", b.errors.slice(0, 5));
}
await browser.close();
