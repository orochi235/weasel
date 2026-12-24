## Replacing the frame config discards the active theme cleanup
- where: apps/forge/mode.ts:31 (followScheme)
- scenario: Edit the frame config in the dev workshop with a story open → the HMR disposal registered by forge.frame.tsx clears the followed roots, and subsequent disposal of an old target has no entry from which to undo its theme. If the old host is removed, its theme rule hold can remain in the document.
- evidence: read
- severity: low
- fix: apps/forge/mode.ts
- size: function
- cause: disposal clears entries before running their cleanup
- confidence: likely

## The accessibility sweep accepts unrelated failures as the ClockFrames exemption
- where: apps/forge/a11y.suite.tsx:37 (judgeFile)
- scenario: ClockFrames stops throwing the recorded usePlayhead error but starts failing during play or teardown → the catch increments faults and the exemption test passes. A new error should fail the sweep and identify the new failure.
- evidence: read
- severity: low
- fix: apps/forge/a11y.known.ts, apps/forge/a11y.suite.tsx
- size: function
- cause: exemption matches any rejection
- confidence: sure

## The accessibility sweep silently skips isolated Select stories
- where: apps/forge/a11y.suite.tsx:55 (judgeFile)
- scenario: Add an accessibility regression to Select's AtTheTopEdge story → the sweep skips it in both modes because it requests isolation for its window-edge placement assertion. The sweep reports success for the file without checking this story or identifying it as unswept.
- evidence: read
- severity: low
- fix: apps/forge/a11y.suite.tsx, packages/forge/src/test/runStory.tsx
- size: design
- cause: isolation is an unconditional silent exclusion
- confidence: sure

## A failed focus probe is counted as a visible ring
- where: apps/forge/a11y.ring.ts:71 (testRing)
- scenario: Tab reaches an item inside a focus-trapped modal whose ring has regressed → the trap denies focus to the start button outside the modal. The sweep returns true before comparing any styles or pixels, so every affected item can pass. An in-trap focus target could let the sweep compare the two states.
- evidence: read
- severity: medium
- fix: apps/forge/a11y.ring.ts
- size: function
- cause: an unavailable comparison is treated as success
- confidence: sure

## An IndexedDB read error leaves an open connection on every smoke retry
- where: apps/forge/e2e/smoke.mjs:60 (trialSaved)
- scenario: Chromium opens the labkit database but aborts the readonly transaction before its requests finish → values.onerror resolves false without closing the database. The polling loop opens another connection on each retry, and any opened connections remain until the page closes.
- evidence: read
- severity: low
- fix: apps/forge/e2e/smoke.mjs
- size: line
- cause: request error omits connection cleanup
- confidence: sure

## The smoke check accepts persistence mode with a fresh browser profile
- where: apps/forge/e2e/smoke.mjs:16 (argument handling)
- scenario: Run smoke.mjs --expect-persisted after a successful run but forget --profile → the script launches an ephemeral context and waits fifteen seconds for a record that cannot be present. Reject the incompatible arguments before opening Chromium.
- evidence: read
- severity: low
- fix: apps/forge/e2e/smoke.mjs
- size: line
- cause: persistence flag has no profile dependency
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

<!-- done: 6 findings, files read: 25 -->
