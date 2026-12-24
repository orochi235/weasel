## Removed sidebar contributions leave their DOM hosts in the trial
- where: packages/labkit/src/trial/sectionBodies.tsx:38 (useSectionBodies)
- scenario: A mounted instrument adds a sidebar section for each selected item, keyed by item ID. Changing selection removes the old section and unmounts its body, but the detached host and its zero claim count remain in the maps for the life of the trial. Visiting new items keeps growing both maps.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: no eviction when a contribution leaves
- confidence: sure

## Config-change hook promises one undo step with histories that split the edit
- where: packages/labkit/src/trial/trialConfigChange.ts:15 (useTrialConfigChange)
- scenario: An instrument mounts trialHistoryOf(history), registers useTrialConfigChange to record an op that applies the panel's stroke color to selected strokes, and changes that color. The adapter supplies record but no batch, so useConfigWrites records the setting first and the handler pushes a separate entry. Undo changes the strokes while leaving the panel on the new color. A slider drag can leave several stroke-edit entries.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistoryOf.ts, packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: the hook's grouping contract exceeds the adapter's optional batch support
- confidence: sure

## A write in the same event as Reset can hide the Reset from descendants
- where: packages/labkit/src/trial/trialResets.ts:27 (TrialResets)
- scenario: A custom Reset button calls the lab's resetTrial command and then sets a trial option in the same React event. The second write creates a new record before React renders, so TrialResets only sees that unmarked record. Its count stays fixed and useTrialScene misses the Reset-specific notification, even though the reset command ran.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts
- size: design
- cause: reset identity is attached to one transient record
- confidence: sure

## Redo can replay a state edit before the earlier mark
- where: packages/labkit/src/trial/trialUndo.ts:82 (trialUndoBindings)
- scenario: A trial with annotations and a custom TrialHistorySource stamping with Date.now() records a mark then an instrument edit in the same millisecond. If the mark's editStamp is the first stamp that millisecond, both stamps are equal. Undo backs out the edit and then the mark, but Redo chooses the instrument edit first, reversing the original order and temporarily showing the edit without its mark.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: mixed timestamp resolution with no shared tie-breaker
- confidence: sure

## Replacing a mounted instrument can break the render hook order
- where: packages/labkit/src/trial/trialContent.tsx:51 (renderTrialContent)
- scenario: Rerender a Lab with a replacement definition for an open instrument of the same name, as covered in Lab.test.tsx. If the previous render callback uses useState and the replacement uses useState followed by useTrialHistory, React reuses the same InstrumentOutput fiber and throws for rendering more hooks than on the previous render. The replacement needs its own hook lifecycle.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: different render callbacks share one React component identity
- confidence: sure

## An empty seed replaces a Map-backed instrument's defaults and crashes Add
- where: packages/labkit/src/trial/trialOps.ts:118 (addTrial)
- scenario: Open the Map-backed Mapped instrument from trialOps.seed.test.ts with the typechecked options { config: {} }. The empty seed names no overrides, but fillConfigDefaults returns it in place of the default Map. initialState calls config.get and throws. An empty overlay should preserve the default Map just as omitting the seed does.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: a present but empty seed is treated as a root replacement
- confidence: sure

## Files read

packages/labkit/src/trial/loupeSwitch.ts
packages/labkit/src/trial/perTrial.ts
packages/labkit/src/trial/renderContext.ts
packages/labkit/src/trial/sectionBodies.tsx
packages/labkit/src/trial/trialConfigChange.ts
packages/labkit/src/trial/trialContent.tsx
packages/labkit/src/trial/trialEdit.ts
packages/labkit/src/trial/trialEditOp.ts
packages/labkit/src/trial/trialHistory.ts
packages/labkit/src/trial/trialHistoryOf.ts
packages/labkit/src/trial/trialOps.ts
packages/labkit/src/trial/trialResets.ts
packages/labkit/src/trial/trialTitle.ts
packages/labkit/src/trial/trialUndo.ts
<!-- done: 6 findings, files read: 14 -->
