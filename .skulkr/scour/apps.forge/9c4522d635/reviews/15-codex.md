## The focus sweep treats focus traps as proof of a visible ring
- where: apps/forge/a11y.ring.ts:71 (testRing)
- scenario: Tab to a control with no focus cue inside a modal that redirects focus back when the probe is focused. The sweep returns true without observing a style or pixel change, so the control passes the ring check.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unavailable comparison treated as a successful check
- confidence: sure

## One broken story exempts every renderable sibling from the accessibility sweep
- where: apps/forge/a11y.suite.tsx:30 (judgeFile)
- scenario: When a file in UNSWEPT contains a story that still throws and another that renders, the test stays green and the renderable story receives neither axe nor keyboard checks. A different failure in the file can also keep the exemption alive after the recorded fault is fixed.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.known.ts
- size: design
- cause: file-wide exemption validated by any thrown error
- confidence: sure

## Hot disposal drops the cleanup for live story themes
- where: apps/forge/mode.ts:31 (followScheme)
- scenario: With a story open, the frame config's HMR disposal clears the map holding the current theme undo. If forge then disposes the old target before another application on that root, its callback finds no entry and leaves the old theme's rule held and attributes stamped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disposal discards undo callbacks
- confidence: sure

## Story theme context omits the font selections applied to the same story
- where: apps/forge/forge.frame.tsx:44 (TrialTheme)
- scenario: Set Font to Inter and read the UI font token through the story's theme context. The context resolves the original theme's font while the host CSS uses Inter. LabkitTrial also passes the original theme to its provider and has the same discrepancy.
- evidence: read
- severity: medium
- fix: apps/forge/fonts.ts
- size: function
- cause: font overrides are applied only through CSS in the frame
- confidence: sure

## The smoke check leaks its launched browser if context or page creation fails
- where: apps/forge/e2e/smoke.mjs:19 (script entry)
- scenario: Chromium launches successfully but a context or initial page cannot be created, for example after a browser process failure during startup. The rejection bypasses the cleanup block. A browser or persistent context that was successfully created should be closed on that path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resource acquisition precedes the cleanup block
- confidence: sure

## The CSF check can log success for a page error during screenshot capture
- where: apps/forge/e2e/csf.mjs:33 (script entry)
- scenario: A story's deferred work throws while Playwright is taking the screenshot. The listener records the error after the script has inspected the array, and the check logs success and exits zero if the screenshot resolves.
- evidence: read
- severity: low
- fix:
- size: line
- cause: error array checked before the final browser action
- confidence: sure

## Focus style comparisons pass invisible outline changes
- where: apps/forge/a11y.ring.ts:76 (testRing)
- scenario: A story control suppresses its outline with outline-style none and sets a different outline color on keyboard focus. The computed color changes without drawing anything. The sweep returns true before comparing pixels, so the control passes with no visible cue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed style change accepted without checking whether it paints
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
apps/forge/e2e/cli.mjs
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

<!-- done: 7 findings, files read: 25 -->
