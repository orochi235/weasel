## An empty opening list makes a default presentation seed throw
- where: packages/labkit/src/lab/openLab.ts:73 (seedPresentedTrial)
- scenario: Mount a presented lab with a registered instrument, `opening={[]}`, and a seed that supplies only config. The fallback passes an empty name to addTrial, which throws. With no default instrument to seed, opening should skip the seed or require its instrument explicitly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty string used for an absent opening instrument
- confidence: sure

## Failed stored-lab initialization leaves the opened store registered
- where: packages/labkit/src/lab/openLab.ts:151 (openStoredLab)
- scenario: Open a stored lab whose opening names an instrument removed during a rename, and whose storage has no trials. Seeding throws after heldOpen registers the cache. The caller receives a rejected promise with no close handle, and later openings on that storage key still flush the orphaned cache. Failed initialization should release the store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initialization after registration has no failure cleanup
- confidence: sure

## Presentation clock readiness disagrees with the trial for automatic config
- where: packages/labkit/src/lab/presentation.tsx:137 (useLabPresentation)
- scenario: An instrument has a numeric config field with an automatic value and returns a clock only above a threshold. Put its stored fallback above the threshold and its automatic value below it. The trial resolves auto and registers no clock, but presentation evaluates the fallback and suppresses every announcement and query response indefinitely. With the threshold crossed the other way, presentation can announce a clockless state before the clock registers.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: presentation evaluates clock capability against unresolved config
- confidence: sure

## One origin listed in two forms receives duplicate clock notifications
- where: packages/labkit/src/lab/presentationMessages.ts:160 (usePresentationMessages)
- scenario: Set `messages.origins` to `['/', 'https://example.com']` on a same-origin host and frame at example.com. Both entries authorize the same window, and each state change or query posts the same message twice. Origin aliases should authorize one delivery.
- evidence: read
- severity: low
- fix:
- size: function
- cause: own-origin alias remains distinct when posting
- confidence: sure

## Outer presentation styles strip the chrome of nested labs
- where: packages/labkit/src/lab/presentation.less:25 (presentation chrome selectors)
- scenario: Present a DOM trial whose content renders another Lab. The nested lab is part of the figure, but the outer lab's descendant selectors hide its shell header, footer, palettes, and viewport controls even when it is in workspace mode. Presentation styles should stop at the nested lab boundary.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selectors match across lab ownership boundaries
- confidence: sure

## Snapshot loading leaves a nonseekable trial at its current time
- where: packages/labkit/src/lab/snapshotCommands.ts:60 (snapshotCommands.loadSnapshot)
- scenario: Save a snapshot of an instrument with a nonseekable stepped clock, let the clock advance, then load the snapshot. The state payload returns to the saved state while holdPosition immediately gives up and the live clock continues from the later elapsed time. Loading should restore the matching time or reject a clock restoration it cannot perform.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: loading delegates all live clock restoration to a seek-only hold
- confidence: sure

## A snapshot without a clock leaves a previous clock position in the trial
- where: packages/labkit/src/lab/snapshotCommands.ts:60 (snapshotCommands.loadSnapshot)
- scenario: Save while a config-dependent clock is disabled, enable it and let it play, and load the first snapshot. The config disables and drops the clock, but loadedFrom preserves its recorded position because the snapshot has no clock. The loaded trial remains associated with the later position, which can be captured by another clockless snapshot or used on reopening with a clock.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/snapshots.ts
- size: line
- cause: absent snapshot clock leaves the destination field intact
- confidence: sure

## A pending snapshot hold stays attached to the clock replaced by the load
- where: packages/labkit/src/lab/snapshotCommands.ts:56 (snapshotCommands.loadSnapshot)
- scenario: Load a snapshot whose config changes an opening-only clock setting such as `step`, with the saved time beyond the current duration. The hold seeks the old clock to its end and waits there. The config change then replaces the handle, and its setup carries the old clock's clamped position. When the new clock's span grows, the hold on the discarded clock cannot move it to the saved time.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: position hold is bound to the handle before new config commits
- confidence: sure

## One lab can pick the focused trial of another lab on window blur
- where: packages/labkit/src/lab/useFocusPick.ts:27 (useFocusPick)
- scenario: Mount two labs against the same populated storage key so both read the same trial ids. With different trials focused in the two labs, move focus into an iframe in the first. Both window blur listeners walk the same active iframe, and the second lab accepts the first lab's trial id and changes its own focus. The deferred focus pick should honor the same lab-body boundary as pointerdown and focusin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: document-wide blur lookup is filtered by id alone
- confidence: likely

## Undocked panel extents can overwrite trial extents
- where: packages/labkit/src/lab/workspaceStore.ts:25 (layoutKeyOf)
- scenario: Give a Workspace trial the caller id `lk-panel-controls` and undock a panel with key `controls`. Their grid node ids are distinct, but the layout reporter stores both under `lk-panel-controls`. A later registration restores the same extent to both tiles.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/storeCommands.ts
- size: design
- cause: persistence drops the trial node namespace
- confidence: sure

## Presentation messages reject seeks on seekable endless clocks
- where: packages/labkit/src/lab/presentationMessages.ts:103 (presentationState)
- scenario: Present a seekable clock with no end. The host sees `seekable: false`, and posting a seek to 500 ms leaves the clock where it was. The command promises seeking on a seekable clock, and the clock's seekInPass helper supports its unbounded span. The message path instead uses the transport's finite-scrubber eligibility for both the reply and the command.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/transportControl.ts
- size: function
- cause: scrubber visibility criteria used as message capability
- confidence: sure

## Omitting a seed override and explicitly supplying undefined share a fingerprint
- where: packages/labkit/src/lab/openLab.ts:69 (seedPresentedTrial)
- scenario: First open a stored presentation with a non-undefined instrument initial state and an empty seed, then reopen with `seed={{ state: undefined }}` for an instrument that accepts undefined state. Cold opening with that seed overrides the state, but reopening keeps the prior state because stableStringify omits undefined members while seed application checks property presence. Both paths should interpret the seed the same way.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fingerprint loses override presence
- confidence: sure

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

<!-- done: 12 findings, files read: 14 -->
