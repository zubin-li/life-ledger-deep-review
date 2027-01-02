import { appSource } from "./helpers/app-source.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

const voice = await import("../ui/voice-checkin.js");

test("voice helper chooses the first supported recording format", () => {
  const supported = new Set(["audio/mp4", "audio/webm"]);
  const Recorder = { isTypeSupported: type => supported.has(type) };
  assert.equal(voice.chooseMimeType(Recorder), "audio/mp4");
});

test("voice duration and journal append stay deterministic", () => {
  assert.equal(voice.formatDuration(0), "00:00");
  assert.equal(voice.formatDuration(65_900), "01:05");
  assert.equal(voice.appendReflection("Earlier note", "Voice draft"), "Earlier note\n\nVoice draft");
  assert.equal(voice.appendReflection("", "Voice draft"), "Voice draft");
});

test("voice input level distinguishes silence from audible speech", () => {
  assert.equal(voice.calculateInputLevel(new Uint8Array(64).fill(128)), 0);
  const speech = Uint8Array.from({ length: 64 }, (_, index) => index % 2 ? 158 : 98);
  assert.ok(voice.calculateInputLevel(speech) > 0.5);
});

test("voice entry is not restricted to today", () => {
  const voiceSource = readFileSync(new URL("../ui/voice-checkin.js", import.meta.url), "utf8");
  const appText = appSource();
  const stylesSource = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
  assert.match(voiceSource, /options\.enabled !== false && !currentContext\.disabled/);
  assert.match(voiceSource, /audioBitsPerSecond: 96000/);
  assert.match(voiceSource, /form\.append\("contextTerms"/);
  assert.doesNotMatch(voiceSource, /currentContext\.isToday &&/);
  assert.match(appText, /Voice reflection cannot be saved to a future date/);
  assert.match(appText, /if \(!pageState\.hostedCloudMode\) return;\n  pageState\.voiceReflection = createVoiceReflection/);
  assert.match(appText, /terms: voiceContextTerms\((?:pageState\.)?selectedPlanningDate\)/);
  assert.match(stylesSource, /\.daily-journal-card \.daily-goals-heading \{ width: 100%; align-items: stretch; flex-direction: column/);
  assert.match(stylesSource, /\.journal-heading-actions \{ width: 100%; flex-direction: row; align-items: center; justify-content: space-between/);
});

test("P0 M6-1: cancel during microphone permission stops late stream and blocks duplicate requests", async () => {
  const names = ["document", "navigator", "MediaRecorder"];
  const descriptors = new Map(names.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let resolvePermission, calls = 0, stopped = 0, constructed = 0;
  const permission = new Promise(resolve => { resolvePermission = resolve; });
  try {
    Object.defineProperty(globalThis, "document", { configurable: true, value: { getElementById: () => ({ close() {} }), addEventListener() {} } });
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia() { calls++; return permission; } } } });
    Object.defineProperty(globalThis, "MediaRecorder", { configurable: true, value: class { constructor() { constructed++; } } });
    voice.create({ context: { disabled: false } });
    const pending = voice.voiceActions().primary();
    await voice.voiceActions().primary();
    assert.equal(calls, 1);
    voice.voiceActions().close();
    resolvePermission({ getTracks: () => [{ stop() { stopped++; } }] });
    await pending;
    assert.equal(stopped, 1);
    assert.equal(constructed, 0);
  } finally {
    for (const key of names) { const descriptor = descriptors.get(key); if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  }
});

// #146: a save that ends after the dialog was closed and opened again belongs to the old session.
const voiceView = () => { let seen; renderToString(createElement(() => { seen = voice.useVoiceView(); return null; })); return seen; };
for (const outcome of ["succeeds", "fails"]) {
  test(`voice save that ${outcome} after close and reopen leaves the new session alone`, async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
    let closed = 0, finish, saves = 0;
    const toasts = [];
    try {
      Object.defineProperty(globalThis, "document", { configurable: true, value: { getElementById: () => ({ close() { closed++; }, showModal() {} }), addEventListener() {} } });
      voice.create({
        context: { date: "2026-03-02", disabled: false },
        onSave: () => { saves++; return new Promise((resolve, reject) => { finish = () => outcome === "succeeds" ? resolve() : reject(new Error("offline")); }); },
        onToast: message => toasts.push(message),
      });
      const actions = voice.voiceActions();
      actions.open();
      actions.setDraft("first reflection");
      const first = actions.save();
      actions.save();
      assert.equal(saves, 1, "a second press while saving does not save twice");
      actions.close();
      actions.open();
      assert.equal(voiceView().saving, false, "the new session can be saved");
      actions.setDraft("second reflection");
      closed = 0;
      finish();
      await first;
      const view = voiceView();
      assert.deepEqual({ closed, draft: view.draft, phase: view.phase, saving: view.saving, error: view.error },
        { closed: 0, draft: "second reflection", phase: "ready", saving: false, error: "" });
      assert.equal(toasts.length, 1, "the old save still reports how it ended");
    } finally {
      if (descriptor) Object.defineProperty(globalThis, "document", descriptor); else delete globalThis.document;
    }
  });
}
