# Android 1.0 design (approved 2026-11-25)

This is the visual target for Android 1.0. The owner approved it on 2026-11-25. The product requirements and scope decisions live in #102 and #86; when anything here conflicts with them, the issues win.

| Path | What it is |
| --- | --- |
| `screens-png/` | The 18 approved screens plus a motion storyboard, rendered at phone size. |
| `screens-html/` | The source mockups, one HTML file per screen. Spacing, radii, shadows, colours and type sizes are exact here: read them from the CSS variables in each file (`--primary`, `--surface`, `--fab-bg`, the mood colours `--good` / `--calm` / `--low`, `--shadow-bubble`, …). |
| `motion.webm` | The motion demo (six signature motions). The full motion table, with springs, curves, durations and haptics, is section e of the spec. |
| `SPEC-v2.1.zh-CN.md` | The full written spec (Chinese): information architecture, flows, type scale, motion timings, the 7 small touches, and edge cases. |

All names, amounts and merchants in the mockups belong to a fictional sample persona.

## What has changed since the spec was written

- **Stack.** Section f of the spec ("self-built tokens + vanilla primitives") predates the current base. Build on what `main` uses now: React with React Aria Components for behaviour, Motion for animation, and `public/tokens.css` as the single token source. Add the Android values from the mockups as a platform layer on top of it; don't start a second token file.
- **Base.** Section i (build plan) and every mention of `public/app.js` refer to the old base, which has since been removed. Keep the screens and behaviour, not the file plan.
- **Scope.** All of it ships in Android 1.0, in one release (#86).
- **Launch splash frequency** (first launch of the day by default) was an implementer's choice, not an owner rule. Keep it as the default, adjustable in Settings.
