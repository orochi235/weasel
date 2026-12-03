# apps.forge findings

## The focus-ring sweep's pixel comparison ignores pseudo-element animations and the fade-out, so a ring drawn on `::before`/`::after` with a transition is reported as missing
- where: apps/forge/a11y.ring.ts:81 (unringed)
- scenario: a control draws its focus ring on `::after` and fades it in with `transition: opacity`. Its computed styles don't change (`lookOf` reads only the element, its parent and first child, never pseudo-elements), so the code falls through to the pixel comparison. `finishing([el, el.parentElement, el.firstElementChild].flatMap(p => p.getAnimations()))` calls `getAnimations()` without `{ subtree: true }`, and that never returns the pseudo-element's CSS transition. So the "focused" screenshot is taken at the start of the fade-in, ring still near-transparent. Then `start.focus()` is followed straight away by the "unfocused" shot, with no wait for the reverse transition. The two pictures can match, and the stop is pushed as unringed even though users see a ring. The pixel path exists precisely for rings the style read can't see, and pseudo-elements are the usual case.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.ring.ts
- size: function
- cause: animations read without `subtree`, and no settle after blur
- confidence: likely

## The Density global's values and default are declared twice, once in the shell's options and again in the frame's `DENSITIES`
- where: apps/forge/themes.ts:35 (trialChoice)
- scenario: someone adds a density option (say `'dense'`) to the shell's `density` global in `forge.shell.tsx:34`. The toolbar offers it, but `trialChoice` doesn't list it in `DENSITIES`, so it silently falls back to `'comfortable'` and the trial never changes. The same happens if the shell's default changes: `trialChoice` keeps its own hard-coded `'comfortable'`. Theme avoids this problem: `THEME_GLOBAL` lives in themes.ts and is built from `THEMES`.
- evidence: read
- severity: low
- fix: apps/forge/themes.ts, apps/forge/forge.shell.tsx
- size: function
- cause: one decision defined in two places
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

<!-- done: 2 findings, files read: 24 -->
