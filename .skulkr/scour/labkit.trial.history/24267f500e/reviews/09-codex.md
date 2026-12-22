## Removed sidebar sections leave their hosts and claim counters behind
- where: packages/labkit/src/trial/sectionBodies.tsx:38 (useSectionBodies)
- scenario: A mounted trial's sidebar contributions come and go with distinct IDs → the hook keeps every detached host and leaves every released claim in its map at zero for the lifetime of the trial. Removed sections should release their hosts and counters.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cached entries are never deleted
- confidence: sure

## The plain History adapter splits settings changes from their derived edits
- where: packages/labkit/src/trial/trialHistoryOf.ts:42 (trialHistoryOf)
- scenario: An instrument uses the documented trialHistoryOf(history) adapter and a useTrialConfigChange handler that applies an op to that same History. A settings write records the settings op and then the handler records a second entry, because useConfigWrites falls back to running without a batch. Undo reverts the derived edit while leaving the control at its new value. Subsequent slider drafts can add more derived edit entries when the slider should be one undo step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adapter omits the batch capability
- confidence: sure

## A descendant's mount-time config write can precede handler registration
- where: packages/labkit/src/trial/trialConfigChange.ts:27 (useTrialConfigChange)
- scenario: The instrument body registers a config handler and renders a child control whose layout effect calls ctx.setConfig on mount. React runs the child's layout effect before the parent's. The setting changes, but the handler that should update the instrument's data only registers afterward.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: registration assumes parent layout effects precede child layout effects
- confidence: sure

## A descendant's mount-time settings write goes onto the fallback history
- where: packages/labkit/src/trial/trialHistory.ts:100 (useTrialHistory)
- scenario: An instrument body calls useTrialHistory and returns a child that initializes a setting in a layout effect. The child writes before the parent's layout effect claims the history, so the write goes to the trial snapshot stack. Once the claim lands, the trial's Undo steps the instrument's history and cannot reach that settings edit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: history claim happens after descendant layout effects
- confidence: sure

## Undo can restore settings while leaving state derived from the newer settings
- where: packages/labkit/src/trial/trialEditOp.ts:24 (TrialEditArgs)
- scenario: An instrument hands over a history and implements the typed onConfigChange callback to derive trial state from a setting. Changing the setting records a settings-only trialEditOp in useTrialSnapshot, and useConfigWrites then stores the callback's returned state. Undo restores the setting without restoring that state or rerunning the callback, leaving the stage and settings panel out of sync.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialSnapshot.ts, packages/labkit/src/trial/useConfigWrites.ts
- size: design
- cause: delegated config entries exclude state even when the config write changes it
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

<!-- done: 5 findings, files read: 14 -->
