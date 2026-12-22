## Removed sidebar contributions leave their portal hosts cached for the trial's lifetime
- where: packages/labkit/src/trial/sectionBodies.tsx:53 (useSectionBodies)
- scenario: An instrument exposes a sidebar section per selected object, keyed by object ID. Selecting successive objects removes the old contributions and unmounts their bodies, but each old ID retains its host element and, if it was opened, a zero-count entry in held. A long-lived trial accumulates both even after the objects are deleted.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/sectionBodies.tsx
- size: function
- cause: caches never evict absent contribution IDs
- confidence: sure

## The eyedropper stays armed if the last loupe is replaced before the next render
- where: packages/labkit/src/trial/loupeSwitch.ts:89 (useLoupeSwitch)
- scenario: Arm the eyedropper and replace the lab's only loupe with a keyed replacement in one commit. The switch observes zero claims and turns off the lens, but the trial's next render sees a mounted loupe again. Its local eyedropper stays armed and the next stage click picks a color despite the last loupe having gone away.
- evidence: read
- severity: low
- fix: packages/labkit/src/trial/loupeSwitch.ts
- size: function
- cause: teardown detected through a rendered boolean
- confidence: sure

## The documented inline history source can trigger a render loop
- where: packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)
- scenario: An instrument calls useTrialHistory({ canUndo, canRedo, undo, redo, subscribe, record }) directly in its render, as the labkit README shows, with stable methods from one editor. On each trial render the new wrapper reruns the layout effect and becomes the slot's new external-store snapshot. That identity change schedules another trial render even when Undo and Redo availability stayed constant.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts, packages/labkit/README.md
- size: design
- cause: wrapper identity drives both registration and the enclosing render
- confidence: sure

## Parent config handlers miss mount-time writes by descendants
- where: packages/labkit/src/trial/trialConfigChange.ts:27 (useTrialConfigChange)
- scenario: The instrument body registers a handler that applies a setting to its editor and returns a child that calls ctx.setConfig in a layout effect to initialize that setting. React runs the child's layout effect before the parent's registration. The config lands, but the handler never applies that initial change to the editor.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialConfigChange.ts
- size: design
- cause: registration occurs after descendant layout effects
- confidence: sure

## Mount-time writes by descendants can go onto the wrong undo stack
- where: packages/labkit/src/trial/trialHistory.ts:99 (useTrialHistory)
- scenario: An instrument body hands over its editor history and returns a child that calls ctx.setConfig in a layout effect. The child's effect runs before the body claims the source, so useTrialSnapshot records the settings write to the fallback snapshot history. Once the claim lands, the visible Undo steps the editor history and cannot reach the initial settings change.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: history claim runs after descendant layout effects
- confidence: sure

## A reset notification disappears when another write replaces its record before render
- where: packages/labkit/src/trial/trialResets.ts:27 (TrialResets)
- scenario: A lab action calls resetTrial and then sets a trial setting synchronously in the same click handler. The settings update replaces the reset's record before React renders. The WeakSet only recognizes the intermediate object, so useTrialResets fails to advance and useTrialScene can skip its explicit reset path when the stored scene value is unchanged.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/storeCommands.ts, packages/labkit/src/state/snapshotActions.ts
- size: design
- cause: reset event encoded in the identity of an intermediate record
- confidence: sure

## A seed cannot pin an auto map to an empty map
- where: packages/labkit/src/trial/trialOps.ts:86 (openingAutoPaths)
- scenario: An instrument declares a map of named presets with an auto resolver and starts it auto. Add a trial with config containing an explicit empty presets map to start with no presets. Seed merging keeps the empty map as a whole leaf, but seededPaths emits no path for it, so auto stays enabled and the resolver's presets appear in the initial state and UI. Reset repeats this.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialOps.ts
- size: function
- cause: pin detection walks record values without distinguishing schema leaves
- confidence: sure

## Trial edit arguments allow an edit to erase state by omitting it
- where: packages/labkit/src/trial/trialEditOp.ts:23 (TrialEditArgs)
- scenario: A caller rebuilding an operation supplies fields 'edit' with a settings-only before value. The type accepts that pairing, and Undo treats the absent state as an intentional undefined and writes it over the instrument state. Conversely, 'settings' accepts a before value containing state and silently ignores it. The live argument type can discriminate the two cases while saved-data decoding preserves the JSON representation of an intentional undefined.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/savedUndo.ts, packages/labkit/src/trial/trialEditOp.ts
- size: design
- cause: operation mode and payload shape are independent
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

<!-- done: 8 findings, files read: 14 -->
