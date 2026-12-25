## Presentation decides whether to wait for a clock using unresolved config
- where: packages/labkit/src/lab/presentation.tsx:137 (useLabPresentation)
- scenario: An instrument has an automatic config field that enables playback and its clock declaration returns a clock only when that field is enabled. The presentation bridge calls the declaration on the stored config, while the trial calls it on the resolved config. If the stored value disables playback, the host can receive clock:false and send play before the real clock registers. With the values reversed, the bridge can wait indefinitely for a clock the trial never creates.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: duplicate clock declaration against different config
- confidence: likely

## A presented nested lab can replace the outer trial's stage
- where: packages/labkit/src/lab/presentation.less:35 (presentation selectors)
- scenario: A DOM trial renders a nested Lab that presents its own trial. When the outer trial is presented too, its own stage is an ancestor of the inner presented marker and a descendant of the outer presented marker with an inner stage below it. The selectors turn the outer stage into display:contents and hide its other content. The outer stage should keep its box and its content while the inner lab presents inside it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: descendant selectors cross nested lab boundaries
- confidence: sure

## An unbounded seekable clock rejects presentation seeks
- where: packages/labkit/src/lab/presentationMessages.ts:128 (run)
- scenario: Present a trial with an infinite-duration, seekable clock. The host sends labkit:seek with a finite shown time. The bridge reports seekable:false and ignores the command because it uses the transport's bounded scrubber predicate. The clock supports seeking and the presentation command documents seeking on seekable clocks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scrubber availability used as clock seek capability
- confidence: sure

## A same-origin selector and its equivalent URL duplicate state messages
- where: packages/labkit/src/lab/presentationMessages.ts:160 (usePresentationMessages)
- scenario: An inline lab at https://example.com uses origins ['/', 'https://example.com/labs']. One query yields two identical state messages to the same window. Both selectors resolve to the same destination.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deduplication before resolving the same-origin selector
- confidence: sure

## A presentation with an empty opening list tries to open an unnamed instrument
- where: packages/labkit/src/lab/openLab.ts:68 (seedPresentedTrial)
- scenario: Mount a lab with available instruments, opening={[]}, and no explicit seed instrument. The workspace opens zero trials as requested, but adding ?present or ?bare makes it throw Unknown instrument: "". An empty opening supplies no default instrument.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty opening converted to an instrument name
- confidence: sure

## A stored lab stays bound when seeding throws
- where: packages/labkit/src/lab/openLab.ts:153 (openStoredLab)
- scenario: Open a stored lab with an instrument whose initialState throws while initializing the opening configuration. openLabStore has already bound the store and heldOpen has registered its record cache. The open promise rejects without handing its caller a close function, so the bound store and held cache survive the failed mount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing cleanup after successful storage open
- confidence: sure

## Loading a snapshot can hold its time on a clock about to be replaced
- where: packages/labkit/src/lab/snapshotCommands.ts:60 (snapshotCommands)
- scenario: Save a snapshot from a seekable clock at 800 ms. Change config so the trial uses a nonseekable clock, then load the snapshot. The command applies the hold to the current nonseekable clock, where it has no effect. The loaded config reopens a seekable clock, but the reopen path carries the old live position instead of consuming the just-loaded seed. The snapshot should restore 800 ms on the replacement clock.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: clock restoration targets pre-load handle
- confidence: sure

## A panel and a trial can overwrite each other's saved extents
- where: packages/labkit/src/lab/workspaceStore.ts:25 (layoutKeyOf)
- scenario: Use Workspace with a trial id lk-panel-settings and a tile panel keyed settings. Their node ids differ, but the layout report stores both extents under lk-panel-settings. The later entry wins and both tiles read that same extent on remount.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts
- size: design
- cause: overlapping persisted layout key namespaces
- confidence: sure

## An unsupported remote seek disables automatic replay
- where: packages/labkit/src/lab/presentationMessages.ts:125 (run)
- scenario: A host sends a seek to a presented nonseekable trial. The transport rejects the seek, but the bridge has already marked the clock touched. The presented transport now skips automatic replay on that clock even though the command did not move it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: touch recorded before checking command applicability
- confidence: sure

## Swapping a trial immediately after focusing it loses the requested focus
- where: packages/labkit/src/lab/storeCommands.ts:90 (useStoreCommands)
- scenario: With the first trial focused, a lab control calls focusTrial on the second trial and swaps that trial in the same event handler. The focus update is pending, so swapTrial reads the previous render's first-trial focus and does not focus the replacement. The pending id names a departed trial, and focus falls back to the first trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/useFocusPick.ts
- size: design
- cause: swap consults render-time focus instead of pending focus
- confidence: sure

## Still readiness can precede the presented trial mounting
- where: packages/labkit/src/lab/still.ts:104 (useStill)
- scenario: A lab in still mode renders a trial whose drawing suspends behind a boundary while an asset loads. The lab body exists and fonts are ready, so three frames mark the still ready while the fallback is visible. When the drawing and its clock arrive later, the still remains ready during their first paint, so a poster capture can take the fallback.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/presentation.tsx
- size: design
- cause: frame countdown starts without a mounted presented stage
- confidence: likely

## Files read

packages/labkit/src/lab/openLab.ts
packages/labkit/src/lab/owningTrial.ts
packages/labkit/src/lab/panelHost.ts
packages/labkit/src/lab/presentation.less
packages/labkit/src/lab/presentation.tsx
packages/labkit/src/lab/presentationMessages.ts
packages/labkit/src/lab/registerActions.ts
packages/labkit/src/lab/snapshotCommands.ts
packages/labkit/src/lab/still.ts
packages/labkit/src/lab/storeCommands.ts
packages/labkit/src/lab/tileChrome.tsx
packages/labkit/src/lab/trialless.ts
packages/labkit/src/lab/useFocusPick.ts
packages/labkit/src/lab/workspaceStore.ts

<!-- done: 11 findings, files read: 14 -->
