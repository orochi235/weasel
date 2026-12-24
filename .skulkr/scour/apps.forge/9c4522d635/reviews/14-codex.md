## Detached story hosts can leave their theme rules installed
- where: apps/forge/mode.ts:49 (followScheme)
- scenario: A themed host is detached before target disposal and an OS scheme event runs in between. The event deletes its entry without running the theme cleanup. The later disposal callback finds no entry, so the shared stylesheet retains the host's rule hold. The disconnected-root sweep on a new apply has the same problem.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pruning bypasses theme cleanup
- confidence: sure

## Replacing the frame config strands existing theme holds
- where: apps/forge/mode.ts:32 (followScheme)
- scenario: Hot disposal runs with a themed story still mounted. Clearing the map discards its undo, so a subsequent target disposal cannot release its theme if the replacement config has not reapplied to that host.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bulk disposal drops cleanup callbacks
- confidence: sure

## A partly fixed story-specific axe exception still passes the stale-exception check
- where: apps/forge/a11y.suite.tsx:64 (judgeFile)
- scenario: An exception names two exports for the same rule and one export is fixed. A violation in the other marks the entire rule seen, so the removed violation's exception keeps passing and could mask a regression in the fixed export.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observations keyed only by rule
- confidence: sure

## An unrelated story failure keeps an UNSWEPT exception alive
- where: apps/forge/a11y.suite.tsx:37 (judgeFile)
- scenario: The ClockFrames timeline fault is fixed but a different export starts throwing for a different reason. The test described as checking the recorded fault still passes because it counts any rejection, and the healthy exports remain excluded from the sweep.
- evidence: read
- severity: low
- fix: apps/forge/a11y.known.ts
- size: design
- cause: exceptions match any rejection in the file
- confidence: sure

## Smoke save verification can match a different trial's record
- where: apps/forge/e2e/smoke.mjs:53 (trialSaved)
- scenario: A reused browser profile already contains a different counter trial saved as "taps" with n = 1. Run the write check on a fresh counter trial in that profile. The old record satisfies the poll immediately, so the script can report that the new trial was saved and close before its debounced write lands.
- evidence: read
- severity: low
- fix:
- size: function
- cause: storage query matches payload without trial identity
- confidence: sure

## An invisible outline can satisfy the focus-ring sweep
- where: apps/forge/a11y.ring.ts:75 (testRing)
- scenario: A button's focus-visible rule sets outline-style and outline-width but leaves outline-color transparent. The computed-style comparison succeeds even when no focus indication is visible, so the pixel check is skipped and the button passes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed style differences treated as painted differences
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
