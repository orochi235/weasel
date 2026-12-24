## Scheme tracking drops the theme cleanup when a story host detaches
- where: apps/forge/mode.ts:48 (followScheme)
- scenario: A themed story host is detached before its target disposal callback runs. An OS mode change or another story's globals update prunes the detached host from the map. The later disposal callback finds no entry, so the theme rule's hold is never released. Pruning should release the same hold as target disposal.
- evidence: read
- severity: medium
- size: function
- cause: pruning bypasses target cleanup
- confidence: sure

## Frame config replacement loses cleanup for its applied themes
- where: apps/forge/mode.ts:32 (followScheme)
- scenario: Edit the frame config during development with a trial open. The HMR callback clears the old config's tracking map. If that host is disposed before a replacement theme is applied, its attributes and theme rule hold survive disposal because the callback can no longer find the entry.
- evidence: read
- severity: low
- size: function
- cause: config disposal clears entries before releasing holds
- confidence: sure

## The focus-ring sweep can silently pass a portaled input without comparing its appearance
- where: apps/forge/a11y.ring.ts:93 (testPortalRing)
- scenario: Tab to an input in a portaled popover. If moving focus to the inserted sibling closes the popover, activeElement is no longer the probe and testRing returns true without observing a visual difference. The sweep should distinguish a failed comparison from a visible focus ring.
- evidence: read
- severity: medium
- size: function
- cause: failed focus transfer is treated as a visible ring
- confidence: sure

## A single broken export keeps healthy exports out of the accessibility sweep
- where: apps/forge/a11y.suite.tsx:30 (judgeFile)
- scenario: Add a healthy export to the excluded ClockFrames story module, or repair only one failing export. As long as another export rejects, the exclusion test passes and the healthy export never receives the axe or keyboard checks in either mode.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.known.ts
- size: design
- cause: render failures are excused by file
- confidence: sure

## The Weight global stops at the Labkit story wrapper
- where: apps/forge/fonts.ts:236 (fontRule)
- scenario: Open a Labkit story, select Inter and change Weight from Regular to Bold. The rule sets font-weight on the story host, but Labkit's base.less sets font-weight directly on the descendant .lk-root, so text inheriting that wrapper's default stays at the theme's light weight.
- evidence: read
- severity: medium
- fix: apps/forge/forge.frame.tsx
- size: function
- cause: inherited weight is reset at the nested root
- confidence: sure

## An in-progress smoke database read can outlive the polling deadline
- where: apps/forge/e2e/smoke.mjs:90 (trialSaved polling)
- scenario: On a persistent profile, the database is being upgraded when the save probe opens its connection. IndexedDB can report blocked and leave the request pending. The probe only settles on error or success, and the polling deadline is checked after awaiting it. The five-second timeout should also cover an outstanding probe.
- evidence: read
- severity: low
- size: function
- cause: deadline is outside an unbounded await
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

<!-- done: 6 findings, files read: 25 -->
