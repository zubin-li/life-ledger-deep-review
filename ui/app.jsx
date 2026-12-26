// The application root: React renders the whole document (shell, pages, dialogs). Mounted by state-store.js
// once the saved state is in memory and before any page script runs, so every script finds its elements.
import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "./shell-store.js";
import "./data-store.js";
import "./today-actions.js";
import "./toast-store.js";
import "./habit-edits.js";
import "./keyboard-shortcuts.js";
import "./calendar-review.js";
import "./reminders.js";
import "./page-events.js";
import "./week-collapse.js";
import { Sidebar } from "./shell/Sidebar.jsx";
import { Topbar } from "./shell/Topbar.jsx";
import { Overlays } from "./shell/Overlays.jsx";
import { TodayView } from "./views/Today.jsx";
import { WeekView } from "./views/Week.jsx";
import { LongRangeView } from "./views/LongRange.jsx";
import { InsightsView } from "./views/Insights.jsx";
import { TimelineView } from "./views/Timeline.jsx";
import { ReviewView } from "./views/Review.jsx";
import { LedgerView } from "./views/Ledger.jsx";
import { HabitsView } from "./views/Habits.jsx";

export function App() {
  return (
    <>
      <div className="app-shell">
        <Sidebar />
        <main className="main-content">
          <Topbar />
          <TodayView />
          <WeekView />
          <LongRangeView />
          <InsightsView />
          <TimelineView />
          <ReviewView />
          <LedgerView />
          <HabitsView />
        </main>
      </div>
      <Overlays />
    </>
  );
}

export function mount(host = document.getElementById("app")) {
  const root = createRoot(host);
  // Synchronous first render: the page scripts that run next query these elements immediately.
  flushSync(() => root.render(<App />));
  return root;
}
