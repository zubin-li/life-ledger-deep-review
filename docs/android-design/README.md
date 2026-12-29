# Android 1.0 design (approved 2026-11-25)

This is the visual target for Android 1.0. The owner approved it on 2026-11-25. The product requirements and scope decisions live in #102 and #86; when anything here conflicts with them, the issues win.

| Path | What it is |
| --- | --- |
| `screens-png/` | The approved screens (17 of the original 18; see below) plus a motion storyboard, rendered at phone size. |
| `screens-html/` | The source mockups, one HTML file per screen. Spacing, radii, shadows, colours and type sizes are exact here: read them from the CSS variables in each file (`--primary`, `--surface`, `--fab-bg`, the mood colours `--good` / `--calm` / `--low`, `--shadow-bubble`, …). |
| `motion.webm` | The motion demo (six signature motions). The full motion table, with springs, curves, durations and haptics, is section e of the spec. |
| `SPEC-v2.1.zh-CN.md` | The full written spec (Chinese): information architecture, flows, type scale, motion timings, the 7 small touches, and edge cases. |

The names, amounts and merchants in the mockups are illustration only, from a fictional persona.

## No sample data in the app

The app never contains sample or fictional data. That means no sample mode, no "Look at a sample" button, and no seeded records. A new install starts empty, or from an imported backup. macOS already works this way.

Screenshots for the README or a store page may show data. Generate it only behind a hidden preview route, as macOS does with `?local-preview=demo-showcase-v1`, so no one can reach it from the app. This decision drops two parts of the design:

- screen 14 (sample mode), which has been removed from this folder;
- the "Look at a sample" button on onboarding screen 2 and the "Enter sample mode" entry in Settings, both still visible in the mockups.

## What has changed since the spec was written

- **Stack.** Section f of the spec ("self-built tokens + vanilla primitives") predates the current base. Build on what `main` uses now: React with React Aria Components for behaviour, Motion for animation, and `public/tokens.css` as the single token source. Add the Android values from the mockups as a platform layer on top of it; don't start a second token file.
- **Base.** Section i (build plan) and every mention of the old single-file app script refer to the old base, which has since been removed. Keep the screens and behaviour, not the file plan.
- **Scope.** All of it ships in Android 1.0, in one release (#86).
- **Launch splash frequency** (first launch of the day by default) was an implementer's choice, not an owner rule. Keep it as the default, adjustable in Settings.
