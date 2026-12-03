## The focus-ring sweep's unfocused picture is taken after `start.focus()` has scrolled the stop away
- where: apps/forge/a11y.ring.ts:85 (unringed)
- scenario: a story taller than the browser test viewport has a Tab stop below the fold. Tab scrolls it into view and the focused shot is taken. Then `start.focus()`, called without `preventScroll`, scrolls back to the `start` button placed before the host, so the stop moves out of the viewport. `shotOf` then positions its `position: fixed` frame at the stop's new off-viewport rect. The element screenshot of that frame either throws (the element can't be scrolled into view), which fails the story's light-mode test, or captures something other than the stop, which compares unrelated pixels. Focusing `start` (and `el` again) with `{ preventScroll: true }` would keep the stop where the focused picture saw it.
- evidence: read
- severity: medium
- size: line
- cause: focus() without preventScroll moves the page between the two pictures
- confidence: likely

## The ring sweep doesn't wait out a ring drawn on a pseudo-element
- where: apps/forge/a11y.ring.ts:82 (unringed)
- scenario: a ring drawn as `:focus-visible::after` (BandEditor's `.seam`, `.edge` and slider thumb do this) changes no computed style that `lookOf` reads, so the stop is judged on pixels alone. `[el, parent, child].flatMap(part => part.getAnimations())` calls `getAnimations()` without `{ subtree: true }`, and that call leaves out the animations of the element's own `::before`/`::after`. A pseudo-element ring that fades in is therefore pictured before it has drawn, and can match the unfocused picture, so the stop is reported as having no ring. `el.getAnimations({ subtree: true })`, or reading the pseudo-elements' styles in `lookOf`, would cover it.
- evidence: read
- severity: low
- size: line
- cause: getAnimations without subtree skips pseudo-elements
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
