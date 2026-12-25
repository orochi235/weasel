## An empty opening list crashes a presented lab with instruments
- where: packages/labkit/src/lab/openLab.ts:68 (seedPresentedTrial)
- scenario: Mount a lab with a valid instrument list, opening={[]}, and present (or use the ?present URL). The normal opening loop accepts the empty list, but presentation passes an empty instrument name to addTrial, which throws. A presentation should resolve a valid default or handle the absence of an opening trial.
- evidence: read
- severity: medium
- size: line
- cause: empty string used as an instrument name
- confidence: sure

## The presentation seed fingerprint conflates omission with an explicit undefined override
- where: packages/labkit/src/lab/openLab.ts:69 (seedPresentedTrial)
- scenario: Open a stored presentation whose instrument initializes state to a value, then revise the seed from omitting state to explicitly specifying state: undefined for an instrument that supports undefined. The seed application distinguishes these states using 'state' in seed, but stableStringify omits undefined properties, so the existing trial is kept. The same mismatch applies to view.
- evidence: read
- severity: low
- size: line
- cause: seed fingerprint loses override presence
- confidence: sure

## An outer presentation strips the workspace chrome of an embedded inner lab
- where: packages/labkit/src/lab/presentation.less:23 (presentation stylesheet)
- scenario: Use a nested lab as a DOM trial's content and present the outer trial. The selectors for shell header, shell footer, palettes, and viewport controls match descendants of the inner lab even if the inner lab is still in workspace mode, hiding its own controls.
- evidence: read
- severity: medium
- size: design
- cause: descendant selectors cross lab boundaries
- confidence: sure

## Presentation detects conditional clocks using unresolved config
- where: packages/labkit/src/lab/presentation.tsx:131 (useLabPresentation)
- scenario: An instrument opts into a clock based on a config field whose auto value differs from its stored value. Clock setup uses the resolved config, whereas presentation calls the declaration with record.config. If the raw value enables the clock and the resolved value disables it, the host receives no initial state and queries are ignored indefinitely. In the reverse case the host can receive a premature clockless state.
- evidence: read
- severity: medium
- size: design
- cause: clock presence inferred from a different config than clock setup
- confidence: likely

## Reopening a stored lab can race its predecessor's final writes
- where: packages/labkit/src/lab/openLab.ts:119 (heldOpen)
- scenario: Edit a trial backed by an asynchronous storage adapter, unmount it, and reopen the same key while the close write is pending. The old cache is removed from openLabs before its close has finished. flushOpen therefore finds nothing to await and the new lab can read the earlier state. This also applies to presentation seeds on the presentation key.
- evidence: read
- severity: medium
- size: function
- cause: registry drops closing caches before their writes finish
- confidence: sure

## Equivalent origin rules produce duplicate presentation state messages
- where: packages/labkit/src/lab/presentationMessages.ts:120 (presentationOrigins)
- scenario: A same-origin host configures origins as ['/', window.location.origin]. Both targets deliver to the same parent on initial announcement and on every query. The host receives two copies of each state since only literal strings are deduplicated.
- evidence: read
- severity: low
- size: function
- cause: self-origin shorthand deduplicated before resolving its origin
- confidence: sure

## A nonseekable trial keeps its current playhead when a snapshot is loaded
- where: packages/labkit/src/lab/snapshotCommands.ts:60 (snapshotCommands.loadSnapshot)
- scenario: On a stepped instrument declared seekable: false, save at 500 ms, play to 900 ms, and load the save. The trial state goes back to the snapshot, but holdPosition immediately returns released for a nonseekable clock without pausing or moving it. The next frame continues off the old playhead even though the snapshot carries 500 ms.
- evidence: read
- severity: medium
- size: design
- cause: snapshot load uses a seek-only restoration path
- confidence: sure

## Loading a snapshot that replaces the clock leaves the hold on the old handle
- where: packages/labkit/src/lab/snapshotCommands.ts:56 (snapshotCommands.loadSnapshot)
- scenario: Save a seekable trial whose clock declares a short step, change config to use a different step, then load the snapshot. The store changes synchronously but the clock is remade in a layout effect. The command holds the old handle. The replacement inherits the old handle's position at that instant but does not inherit the hold, so later duration changes cannot restore a saved time that the span initially clamps.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/snapshotCommands.ts, packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: load hold keyed by trial but bound to a superseded handle
- confidence: sure

## A still can report ready before a later clock is positioned and drawn
- where: packages/labkit/src/lab/still.ts:103 (useStill)
- scenario: Take a still at 500 ms of a trial with a config-dependent clock that starts disabled and is enabled by an auto value produced after initial rendering. The one-time settle timer can set ready before the new clock registers. Registration then seeks or steps the clock without clearing ready or waiting for its paint, so a capture can read ready alongside the previous frame.
- evidence: read
- severity: medium
- size: function
- cause: readiness tracks only the first settle timer
- confidence: likely

## Swapping a just-focused trial can send focus to the first tile
- where: packages/labkit/src/lab/storeCommands.ts:90 (useStoreCommands.swapTrial)
- scenario: With A focused and B second, call focusTrial(B) and swapTrial(B, anotherInstrument) in the same event. The swap reads A from the previous render's focusedTrialId and never transfers the pending B focus. After React batches the updates, B no longer exists so useFocusedTrial falls back to A instead of focusing B's replacement.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts, packages/labkit/src/lab/useFocusPick.ts
- size: function
- cause: swap reads render-time focus outside the queued focus update
- confidence: sure

## A caller-selected trial ID can overwrite an undocked panel's saved extent
- where: packages/labkit/src/lab/workspaceStore.ts:25 (layoutKeyOf)
- scenario: Use Workspace with a trial id of lk-panel-settings and a tiled panel with key settings. Their grid node IDs are distinct, but both persist under lk-panel-settings. Resize them to different spans and reopen the workspace. Only one extent survives and both tiles read it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/workspaceStore.ts, packages/labkit/src/lab/storeCommands.ts
- size: design
- cause: persistence removes the trial namespace
- confidence: sure

## Saving a snapshot can turn a declared clock setting into a persisted override
- where: packages/labkit/src/lab/snapshotCommands.ts:43 (snapshotCommands.saveSnapshot)
- scenario: An instrument's clock origin follows an auto config value. The trial declares the resolved origin, for example 100 ms, while the snapshot command re-evaluates the declaration against a stored value of 0 ms. clockPosition then records 100 ms as an explicit origin override and writes it to the live trial as well as the snapshot. If auto resolves to 200 ms on the next mount, the persisted override can reopen the clock at origin 100 ms.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/snapshotCommands.ts, packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: snapshot capture compares against an unresolved clock declaration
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
