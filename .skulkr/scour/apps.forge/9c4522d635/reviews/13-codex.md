## A story-scoped axe exception can remain stale for an individual story
- where: apps/forge/a11y.suite.tsx:64 (judgeFile)
- scenario: Give two exports the same scoped exception and fix the violation in one. The remaining export adds the rule to seen, so the stale exemption survives and can mask a regression in the fixed export. The stale check should track each scoped story and rule pair.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sightings keyed only by rule
- confidence: sure

## A different render failure can keep an obsolete UNSWEPT exception passing
- where: apps/forge/a11y.suite.tsx:37 (judgeFile)
- scenario: ClockFrames stops throwing the documented usePlayhead error but starts throwing another error. Any rejected run increments faults, so the test still passes and the entire file stays out of the sweep. The check should require the documented failure and surface unexpected ones.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.known.ts
- size: function
- cause: render failures counted without checking their identity
- confidence: sure

## The focus test can treat a removed portal item as visibly focused
- where: apps/forge/a11y.ring.ts:75 (testRing)
- scenario: Tab into a portaled menu whose blur handler closes the menu when focus moves to the inserted probe. Focusing the probe can succeed and remove the original item. Its computed style now differs, so the test returns true even though no ring was established, and subsequent Tab steps lose the original position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison assumes focus restoration and a still-connected stop
- confidence: likely

## The Font global changes DOM text while HUD text keeps the trial theme's original face
- where: apps/forge/forge.frame.tsx:43 (TrialTheme)
- scenario: Open hud/ButtonWidget and select JetBrains Mono in the Font global. fontRule changes the host's UI font token, so the DOM Button picks it up. The HUD button reads useThemeOptional().resolved and continues to measure and render with the unmodified theme's UI font. Both buttons should use the chosen face. LabkitTrial likewise publishes the base theme while its DOM receives the font override.
- evidence: read
- severity: medium
- fix: apps/forge/themes.ts, apps/forge/fonts.ts
- size: design
- cause: CSS font rules and the React theme context use different token sources
- confidence: sure

## Pruning a disconnected trial drops the only callback that can release its theme
- where: apps/forge/mode.ts:49 (followScheme)
- scenario: A themed target leaves the document and is pruned on a scheme change before its GlobalsTarget is disposed. When disposal arrives, forget finds no map entry and never calls the release returned by applyTheme. The same loss occurs when the frame's HMR disposal clears the map before a target's own disposal. The old theme rule can remain held in the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: map entries are discarded before releasing their theme applications
- confidence: sure

## Two base themes with the same name get the same cached font theme
- where: apps/forge/fonts.ts:159 (fontTheme)
- scenario: Pass two distinct Theme objects with the same name and the same Font selection to fontTheme. The second result extends the first base and returns its colors and other tokens. The theme engine explicitly supports different themes sharing a name, including simultaneous applications.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache keyed by base name instead of theme identity
- confidence: sure

## The persistence smoke check accepts a run with no persistent profile
- where: apps/forge/e2e/smoke.mjs:16 (smoke runner)
- scenario: After the first smoke run, invoke --expect-persisted and omit --profile. The script launches a fresh temporary browser context and then times out waiting for taps: 1, presenting an invocation error as a persistence failure. A persisted check needs a profile and should reject the argument combination before launching.
- evidence: read
- severity: low
- fix:
- size: line
- cause: persistence flag accepted without its required profile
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
