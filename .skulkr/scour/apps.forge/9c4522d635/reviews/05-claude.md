## The focus-ring sweep stops judging a story after 40 Tab presses and doesn't report the cutoff
- where: apps/forge/a11y.ring.ts:68 (unringed, `max = 40`)
- scenario: a story with more than 40 Tab stops (a PropertyPanel, Prefs or DataGrid story with many rows) has only its first 40 stops judged. Stops in portals and stops past the end of the host also use up presses. When the loop runs out at `i === max`, it returns what it found so far, so a missing ring on stop 41 or later passes in silence. It should either keep going until Tab leaves the host or wraps around, or report that the story was cut off.
- evidence: read
- severity: low
- fix: apps/forge/a11y.ring.ts
- size: line
- cause: fixed iteration cap with a silent exit
- confidence: sure

## A focus ring that fades in on a pseudo-element isn't waited for, so the sweep can report it as missing
- where: apps/forge/a11y.ring.ts:78 (unringed)
- scenario: a control draws its ring on `::after` (or `::before`) and fades its opacity in with a transition. `Element.getAnimations()` without `{ subtree: true }` leaves out pseudo-element animations, so `finishing` doesn't wait for the fade. `lookOf` reads only the element's own computed styles, so it sees no change and the pixel comparison decides. The focused screenshot is taken at the start of the fade and can match the unfocused one, and the control is reported as having no ring. The sweep should wait for `el.getAnimations({ subtree: true })`.
- evidence: read
- severity: low
- fix: apps/forge/a11y.ring.ts
- size: line
- cause: pseudo-element animations not collected
- confidence: likely

## The e2e scripts treat `--help` and unknown flags as input and run for real
- where: apps/forge/e2e/smoke.mjs:7 (argument parsing); apps/forge/e2e/csf.mjs:6
- scenario: `node apps/forge/e2e/smoke.mjs --help` (or a mistyped `--expect-persist`) drops the flag and launches Chromium against the dev server. That run writes a screenshot and IndexedDB records, and a mistyped `--expect-persisted` runs the wrong set of steps. `csf.mjs --help` takes `--help` as the origin, so every check fails on `goto`. Per the repo's CLI rule, `--help` should print usage and exit 0, and an unknown flag should be an error.
- evidence: read
- severity: low
- size: function
- cause: no flag validation
- confidence: sure

## Files read
apps/forge/DevtoolsDock.tsx
apps/forge/a11y.files.ts
apps/forge/a11y.known.ts
apps/forge/a11y.ring.ts
apps/forge/a11y.shards.ts
apps/forge/a11y.suite.tsx
apps/forge/devtools.module.css
apps/forge/devtools.tsx
apps/forge/e2e/csf.mjs
apps/forge/e2e/smoke.mjs
apps/forge/e2e/stories.d.mts
apps/forge/e2e/stories.mjs
apps/forge/fonts.ts
apps/forge/forge.frame.tsx
apps/forge/forge.shell.tsx
apps/forge/frame.css
apps/forge/icons.gen.ts
apps/forge/icons/index.mjs
apps/forge/libraries.css
apps/forge/libraries.ts
apps/forge/mode.ts
apps/forge/themes.ts
apps/forge/vite.config.ts
apps/forge/viteShared.ts

<!-- done: 3 findings, files read: 24 -->
