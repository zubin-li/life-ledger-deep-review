// The page runtime that used to be the classic script public/app.js (ui/legacy/*.js): selection, rendering
// glue, dialogs, backup, cloud status and boot. The modules still talk to each other and to the classic page
// scripts by bare global names, as the one script did; runtime() recreates that at the same moment app.js ran
// (state-store.js calls it between core.js and the classic scripts that followed app.js).
// ponytail: global names are the bridge until each module imports what it uses; the boundaries test ratchets this.
import * as runtimeSetup from "../runtime.js";
import { variables as pageVariables } from "../page.js";
import { functions as languageFunctions } from "../page-language.js";
import * as m2 from "./demo.js";
import { connectData } from "../data-bridge.js";
import * as m4 from "./google-calendar.js";
import * as m5 from "../habit-model.js";
import * as m7 from "../page-render.js";
import * as m8 from "./foundation-bridge.js";
import * as m11 from "./backup.js";
import * as m14 from "./week-journal.js";
import * as m15 from "./journal.js";
import * as m16 from "../boot.js";
import * as m17 from "./profile-settings.js";

// The data bridge is a ui/ module; it only needs its moment in the start order.
const m3 = { functions: {}, variables: {}, init: connectData };
const m1 = { functions: languageFunctions, variables: {}, init() {} };
const pageState = { functions: {}, variables: pageVariables, init() {} };
const { initRuntime, ...runtimeFunctions } = runtimeSetup;
const m0 = { functions: runtimeFunctions, variables: {}, init: initRuntime };
const modules = [pageState, m0, m1, m2, m3, m4, m5, m7, m8, m11, m14, m15, m16, m17];
let started = false;
export function runtime() {
  if (started) return;
  started = true;
  // Functions and variables first (a classic script's declarations exist before its first statement runs) …
  for (const { functions, variables } of modules) {
    Object.assign(globalThis, functions);
    for (const [name, [get, set]] of Object.entries(variables)) {
      Object.defineProperty(globalThis, name, { configurable: true, enumerable: true, get, set });
    }
  }
  // … then every top-level statement, in the original file order.
  for (const module of modules) module.init();
}
