## Removed sidebar contributions leave their hosts and counters behind
- where: packages/labkit/src/trial/sectionBodies.tsx:38 (useSectionBodies)
- scenario: A trial supplies sidebar contributions keyed by the objects currently open for editing. Opening and closing objects with fresh IDs leaves a detached host element and a zero-count map entry for every ID until the entire trial unmounts. Removing a contribution should release its host and counter while preserving the host during docking moves.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/sectionBodies.tsx
- size: function
- cause: host entries and zero-count claims are never evicted
- confidence: sure

## A batched reset followed by a trial write can disappear from the reset signal
- where: packages/labkit/src/trial/trialResets.ts:26 (TrialResets)
- scenario: A lab button calls resetTrial and then changes a setting in the same event. The second command replaces the marked record before React renders, so useTrialResets never changes. A scene instrument whose initial state contains the same saved scene can then miss its reset notification. Two resets in one event likewise increment the documented count only once.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts, packages/labkit/src/state/trialRestarts.ts
- size: design
- cause: reset events are inferred from the identity of the latest rendered record
- confidence: sure

## Cloned trials can share nested reset-seed values with the original
- where: packages/labkit/src/trial/trialOps.ts:155 (cloneTrial)
- scenario: Add a trial with a nested Map setting in its config seed, then clone it. copyTree retains the Map reference in configSeed while structuredClone only detaches the active config. Reset both trials and their active settings again reference the same Map. An instrument that updates the Map in place can then change the other trial's setting and its next reset value.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/trialOps.ts
- size: function
- cause: reset seeds are copied only through arrays and plain records
- confidence: sure

## A replacement loupe can inherit an armed eyedropper
- where: packages/labkit/src/trial/loupeSwitch.ts:88 (useLoupeSwitch)
- scenario: Arm the eyedropper, then replace the lab's sole loupe in one React commit. Releasing the old mount and claiming the replacement both happen before the trial renders, so the trial reads mounted=true throughout its renders and keeps dropper=true. The first click with the replacement picks a color even though the last loupe went away in between.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/loupeSwitch.ts
- size: function
- cause: the eyedropper resets from a rendered presence flag that can miss the last release
- confidence: sure

## A child layout effect can write settings before its instrument's handler mounts
- where: packages/labkit/src/trial/trialConfigChange.ts:27 (useTrialConfigChange)
- scenario: An instrument registers useTrialConfigChange in its body component and returns a measurement child that calls ctx.setConfig in its first layout effect, as the Measured test does in the same component as its registration. React runs the child's layout effect first, so this write lands with no parent handler and leaves derived state stale. The same ordering against useTrialHistory can also record the write on the fallback stack.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: ancestor registration and descendant writes share the layout-effect phase
- confidence: sure

## Saving an edit can pass an absent state into the instrument's serializer
- where: packages/labkit/src/trial/trialEditOp.ts:40 (copyOf)
- scenario: An instrument starts with undefined, later writes a Tally, and supplies a codec whose serialize reads the Tally's fields. The undo snapshot intentionally bypasses that codec for undefined but emits an own state property with value undefined. savedTrialHistory sees the property and calls serialize(undefined), throwing while saving the history. The missing-state side should round-trip as undefined.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts
- size: line
- cause: snapshot copying and persistence disagree about whether undefined goes through the codec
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
