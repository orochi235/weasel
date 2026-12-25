## Presenting with an empty opening list tries to open an unnamed instrument
- where: packages/labkit/src/lab/openLab.ts:68 (seedPresentedTrial)
- scenario: Mount a presented Lab with instruments and an explicit empty opening list, without a seed instrument. The empty-string fallback reaches addTrialOp, which throws Unknown instrument. An empty opening list normally opens no trials.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing opening treated as instrument name
- confidence: sure

## Outer presentation styles collapse the workspace of a nested presenting lab
- where: packages/labkit/src/lab/presentation.less:35 (presentation selectors)
- scenario: Present an outer trial whose stage contains a nested lab, then present a trial in that nested lab. The outer body's descendant selector matches the outer presented trial and its stage wrappers because they contain the inner presented trial. It turns those boxes into display contents and hides branches of the outer stage unrelated to the inner trial.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: descendant selectors cross lab boundaries
- confidence: sure

## Presentation can wait forever for a clock the trial deliberately leaves off
- where: packages/labkit/src/lab/presentation.tsx:137 (useLabPresentation)
- scenario: Give an instrument a clock declaration that returns null when a config switch is off. Leave the switch on Auto with its pinned value true and its resolved value false. The trial declares no clock from the resolved config, but presentation expects one from the record's pinned config. Even a host query gets no clockless state because the message listener never starts. With the values reversed the host can instead get a premature clockless state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/presentationMessages.ts, packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: clock readiness calculated from unresolved config
- confidence: sure

## A stored lab leaks its open registration if seeding throws
- where: packages/labkit/src/lab/openLab.ts:153 (openStoredLab)
- scenario: Open a stored presentation whose seed still names an instrument removed from the lab. openLabStore binds the storage records, heldOpen retains the cache, then addTrialOp throws for the missing name. The rejected open never delivers its close callback, so the cache stays registered and subsequent opens keep flushing it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure after acquiring storage ownership skips close
- confidence: sure

## A late storage read can replace a newly selected presentation seed with an old trial
- where: packages/labkit/src/lab/openLab.ts:153 (openStoredLab)
- scenario: Reopen a stored embed with a changed seed while its storage read is delayed past the cache's initial wait. The presentation seeds the temporary empty store. When the read lands, mergeLate puts the stored trials ahead of the temporary trial, and the default focus now presents the old seed. The seed replacement check already ran and never sees the late records.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: design
- cause: seed reconciliation runs before late hydration
- confidence: sure

## Overlapping message origins emit duplicate state updates
- where: packages/labkit/src/lab/presentationMessages.ts:160 (usePresentationMessages)
- scenario: For an inline lab or a same-origin iframe, set origins to both '/' and its explicit origin URL. Each query and clock update posts identical state twice to the same host because both targets match the same destination.
- evidence: read
- severity: low
- fix:
- size: function
- cause: equivalent target origins survive normalization
- confidence: sure

## Still readiness can precede a suspended instrument's first paint
- where: packages/labkit/src/lab/still.ts:104 (useStill)
- scenario: A presented instrument suspends under a Suspense boundary in its content while a lazy renderer or asset loads. The lab body exists and fonts and three frames can settle while the boundary still shows its fallback. A poster client reading lk-lab--still-ready can capture the fallback since readiness never waits for the instrument to paint.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: readiness driven by frame count without content readiness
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

<!-- done: 7 findings, files read: 14 -->
