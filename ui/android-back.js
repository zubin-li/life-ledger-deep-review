// Android hardware Back closes the top layer instead of exiting the app (issue #90). Android app only: the
// browser and the Mac app keep their own Back behaviour. Layering logic: core/navigation.js; DOM side: android-back-dom.js.
import { switchToView } from "./boot.js";
import { closeDrawer } from "./views/DayDrawer.jsx";
import { pageState } from "./page.js";
import { installAndroidBack } from "./android-back-dom.js";

export function bindAndroidBack() {
  installAndroidBack({ enabled: pageState.androidNativeBackup, doc: document, win: window, history, closeDrawer, switchToView });
}
