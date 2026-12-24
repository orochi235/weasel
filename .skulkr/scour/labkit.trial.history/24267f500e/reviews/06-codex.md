## Removed sidebar sections leave their body hosts cached for the life of the trial
- where: packages/labkit/src/trial/sectionBodies.tsx:38 (useSectionBodies)
- scenario: An instrument contributes a sidebar section keyed by the current inspected object, and the user switches among objects without closing the trial. Each new section ID leaves a detached host in hosts, and every displayed ID leaves a zero-count entry in held. Neither map evicts removed IDs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/sectionBodies.tsx
- size: function
- cause: permanent caches keyed by changing contribution IDs
- confidence: sure

## Replacing the last loupe in one commit can keep the eyedropper armed
- where: packages/labkit/src/trial/loupeSwitch.ts:89 (useLoupeSwitch)
- scenario: With the eyedropper armed, replace the mounted loupe with a keyed new instance in the same commit. The old mount releases and the new one claims before the trial renders. The mounted snapshot is true again by that render, so the reset is skipped and the next stage click is still a color pick.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/loupeSwitch.ts
- size: function
- cause: reset depends on rendering a transient unmounted snapshot
- confidence: sure

## A child layout effect can write settings before the instrument registers its config handler
- where: packages/labkit/src/trial/trialConfigChange.ts:27 (useTrialConfigChange)
- scenario: Register the hook in an instrument body and render a child that calls ctx.setConfig from its mount layout effect, for instance after measuring its element. React runs the child's layout effect before the enclosing body's registration. The config lands, but the handler that updates the instrument's data misses the write.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useConfigWrites.ts
- size: design
- cause: descendant mount effects run before ancestor layout registrations
- confidence: sure

## A child layout effect can record settings on the wrong history
- where: packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)
- scenario: An instrument body registers its history and renders a child that writes a setting in its mount layout effect. The child writes first, so useTrialSnapshot records on the trial's fallback history. The instrument history then mounts and the trial's controls switch to it, leaving the mount-time settings step unreachable through those controls.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: child writes precede ancestor history registration
- confidence: sure

## A subsequent record write in the same batch can erase the Reset signal
- where: packages/labkit/src/trial/trialResets.ts:27 (TrialResets)
- scenario: An instrument using useTrialScene starts with state.scene null and edits only the live selection. A chrome action resets the trial and then changes its title before React renders. The title write replaces the record marked by Reset, so the counter does not advance. With state.scene still null, useTrialScene sees neither a state arrival nor a Reset and skips rebuilding the initial selection.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts, packages/labkit/src/state/snapshotActions.ts
- size: design
- cause: Reset event attached to one intermediate record identity
- confidence: sure

## Edit op arguments permit a state-restoring step with a settings-only snapshot
- where: packages/labkit/src/trial/trialEditOp.ts:22 (TrialEditArgs)
- scenario: A caller builds an op with fields set to 'edit' and before set to readTrialSettings(record). The arguments typechecks because before is independently typed as a union. Undo then writes undefined as the trial's state, even when the instrument had a defined state. The snapshot shape should follow the field selection.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/trialEdit.ts, packages/labkit/src/state/savedUndo.ts
- size: design
- cause: field selector and snapshot type are independent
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
