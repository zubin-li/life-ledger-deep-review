import test from "node:test";
import assert from "node:assert/strict";
import * as RB from "../ui/review-bars.js";

test("rollPanelTextValues rolls when stored value changes", () => {
  const dataset = {};
  const cells = [{ textContent: "72%" }, { textContent: "—" }];
  const scope = {
    get dataset() {
      return dataset;
    },
    querySelectorAll() {
      return cells;
    },
  };
  const rolled = [];
  const rollText = (el, next, prev) => rolled.push({ next, prev });
  RB.rollPanelTextValues(scope, "strong", "rvWd", rollText);
  assert.equal(rolled.length, 0);
  assert.equal(dataset["rvWd-0"], "72%");
  cells[0].textContent = "81%";
  RB.rollPanelTextValues(scope, "strong", "rvWd", rollText);
  assert.equal(rolled.length, 1);
  assert.deepEqual(rolled[0], { next: "81%", prev: "72%" });
});

