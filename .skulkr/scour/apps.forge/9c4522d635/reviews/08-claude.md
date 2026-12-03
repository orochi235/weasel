## Focus-ring sweep stops judging a story's Tab stops after 40, with no notice
- where: apps/forge/a11y.ring.ts:63 (unringed)
- scenario: a story with more than 40 Tab stops (a Prefs, PropertyPanel or DataGrid story holding many controls), or one whose Tab order passes through portal stops. Stops reached outside the host still use up the `max` budget. The loop ends after 40 Tabs and returns as if every remaining stop drew a ring, so a missing ring on stop 41 or later never fails the sweep. It should report that the story exceeded `max` (or fail), so the cap can't hide stops.
- evidence: read
- severity: low
- fix: apps/forge/a11y.ring.ts, apps/forge/a11y.suite.tsx
- size: function
- cause: silent iteration cap
- confidence: sure

## The unfocused comparison shot scrolls the page, so a stop below the fold is never flagged
- where: apps/forge/a11y.ring.ts:84 (unringed)
- scenario: a story taller than the viewport, with an unringed control below the fold. Tab scrolls that control into view and `shotOf` captures it. Then `start.focus()` (no `preventScroll`) scrolls back up to the start button, which sits before the host. The second `shotOf` measures the control's new, off-screen rect: Playwright either captures a different region or fails on a fixed element outside the viewport. So the two pictures differ, or the test throws, and a stop with no ring passes as ringed. `el.focus()` at line 87 scrolls back, so the next stop starts out of step as well. The fix is `start.focus({ preventScroll: true })` and `el.focus({ preventScroll: true })`.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.ring.ts
- size: line
- cause: focus() without preventScroll moves the viewport between the two shots
- confidence: likely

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

<!-- done: 2 findings, files read: 24 -->
