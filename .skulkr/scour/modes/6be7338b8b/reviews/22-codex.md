## Discard can undo a different edit after restoring history
- where: packages/modes/src/historySession.ts:60 (stepBack)
- scenario: In an unjournaled mode, push an edit with id 1 on a fresh history, then restore a saved history whose top entry also has id 1 and describes a different edit. History.restore replaces stacks without applying ops. Discard matches the id and undoes the restored entry instead of reversing the mode's edit. For example, a mode edit of +1 and a restored entry of +100 leave the counter at -99 instead of 0.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionLog.ts
- size: design
- cause: session records use ids across snapshot replacement
- confidence: sure

## Discard loses its place when a history listener writes during undo
- where: packages/modes/src/historySession.ts:46 (step)
- scenario: Make a +1 edit in an unjournaled mode and register a one-shot history subscriber that applies +10 when discard undoes +1. The subscriber pushes before undo returns, so the undo depth is back to its starting value. Discard inverts +1 again in its fallback, leaving 9 instead of keeping the subscriber's +10 with the mode edit removed.
- evidence: read
- severity: medium
- size: design
- cause: undo depth is used as the identity of a completed move
- confidence: sure

## A discard inside a history subscriber can miss an edit already applied
- where: packages/modes/src/historySession.ts:33 (beginHistorySession)
- scenario: In an unjournaled mode, a one-shot history subscriber responding to a +1 push applies another +10 edit and calls discard. History queues the nested push notification. Discard reverses the +1 it has seen and closes the session before the +10 is delivered, leaving +10 from the mode in the document.
- evidence: read
- severity: medium
- fix: packages/history/src/versionClock.ts
- size: design
- cause: discard assumes observation is synchronous even within notification
- confidence: sure

## Journal-open notifications can strand a second mode's journal
- where: packages/modes/src/machine.ts:110 (enterMode)
- scenario: Use a machine with scene.history. While entering path-edit, a one-shot scene subscriber enters text-edit when scene.history.beginJournal notifies. The machine still reports normal, so the inner entry succeeds and the scene opens a child journal. The outer entry overwrites the machine's mode and journal with path-edit and its parent journal. Edits go to the child, and closing path-edit throws because the child is still open.
- evidence: read
- severity: medium
- size: function
- cause: opening a journal notifies before the machine reserves the transition
- confidence: sure

## Closing a detached mode during attach leaves a journal open in normal mode
- where: packages/modes/src/machine.ts:150 (attach)
- scenario: Create a detached machine initially in crop with scene.history and subscribe once to the scene to leave the mode when the journal opens. The scene notifies inside beginJournal, before the machine stores the journal. The listener closes crop and finds nothing to settle. Attach then saves the new journal while the registry says normal, so later scene edits still enter the crop transaction.
- evidence: read
- severity: medium
- size: function
- cause: synchronous journal-open notification can close the mode before attachment completes
- confidence: sure

## Unmounting during a nested edit leaves the mode recording
- where: packages/modes/src/useModeMachine.ts:44 (useModeMachine)
- scenario: Open a mode on a scene, begin a nested edit through scene.history.beginJournal, then unmount the component using useModeMachine while the child is still open. Detach tries to commit the parent and throws because it has a child. Cleanup never removes the accessor. Even if the child later closes, the parent journal remains open and receives subsequent edits on the scene.
- evidence: read
- severity: medium
- fix: packages/modes/src/machine.ts
- size: design
- cause: effect cleanup assumes a parent journal can always commit
- confidence: sure

## Edits in layout effects escape the initial mode's transaction
- where: packages/modes/src/useModeMachine.ts:40 (useModeMachine)
- scenario: Call useModeMachine with initial crop, then apply a page edit in a layout effect in the same component. The machine already reports crop, but its passive effect has yet to attach, so the edit goes to base history. Canceling crop after mount leaves the edit applied.
- evidence: read
- severity: medium
- size: design
- cause: initial mode is live before recording starts
- confidence: sure

## Discard can resurrect a node after history skipped its undo
- where: packages/modes/src/historySession.ts:101 (takeBackRest)
- scenario: Add a node in a scene, then remove it through an untracked edit before entering an unjournaled mode. Undo during the mode moves the original add entry to redo but skips the missing node. Clear history and discard the mode. The fallback applies the add again as a new scene edit even though the undo changed nothing. The absent node should stay absent.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionLog.ts
- size: design
- cause: fallback reverses the declared entry instead of the operations the step applied
- confidence: sure

## Undoing throwaway edits leaves an ever-growing set of session IDs
- where: packages/modes/src/sessionLog.ts:69 (note)
- scenario: In a long-lived unjournaled mode on a nonbranching capped history, repeatedly make an edit, undo it, and drop redo. The edit's log record cancels out and history releases the entry, but created retains its id until the mode closes. Memory grows with the number of throwaway edits even though neither history nor the discard log has any left.
- evidence: read
- severity: low
- size: function
- cause: created tracks all pushes without retiring unreachable canceled entries
- confidence: sure

## Recreating a retired redo entry loses its saved selection
- where: packages/modes/src/redoAtEntry.ts:38 (stepOnto)
- scenario: With nonbranching history and selection support, move a node, select B, and undo the move so the redo entry saves B. In an unjournaled mode make an edit that retires the redo entry, then discard the mode. The fallback pushes the move's ops without its selection metadata and undoes the rebuilt entry. Redoing the move now restores the selection from reconstruction instead of B.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts, packages/history/src/historyTypes.ts, packages/history/src/recording.ts
- size: design
- cause: redo reconstruction preserves ops and label but drops selection
- confidence: sure

## A new host wrapper splits an open mode into multiple undo entries
- where: packages/modes/src/useModeMachine.ts:47 (useModeMachine)
- scenario: Pass a host wrapper with the same history and the same underlying accessor setter on each render, for example an inline object adapting a scene. Rerender after one crop edit, make another edit and commit crop. The machine remains the same, but the effect has committed its first journal and attached a new one. The crop takes two undos, and cancel after the rerender can only reverse its second part.
- evidence: read
- severity: medium
- size: function
- cause: accessor wiring and journal attachment share the host object's identity
- confidence: sure

## Switching from a soft mode throws if an exit listener already opened a mode
- where: packages/modes/src/enterModeOn.ts:24 (enterModeOn)
- scenario: From path-edit, request text-edit on a target. A registry listener reacts to the switch through normal and enters text-edit on that same target. The outer helper then calls enterMode again and throws, even though its documented same-mode same-target case is already settled.
- evidence: read
- severity: low
- size: function
- cause: target and mode checked only before notifying exit listeners
- confidence: sure

## Files read

packages/modes/src/capabilities.ts
packages/modes/src/decorations.ts
packages/modes/src/eligibility.ts
packages/modes/src/enterModeOn.ts
packages/modes/src/frozen.ts
packages/modes/src/historySession.ts
packages/modes/src/index.ts
packages/modes/src/machine.ts
packages/modes/src/modeDefinition.ts
packages/modes/src/nouns.ts
packages/modes/src/pbt.fixture.ts
packages/modes/src/presets/default.ts
packages/modes/src/react.ts
packages/modes/src/redoAtEntry.ts
packages/modes/src/registry.ts
packages/modes/src/scopingLayer.ts
packages/modes/src/sessionLog.ts
packages/modes/src/useModeId.ts
packages/modes/src/useModeMachine.ts

<!-- done: 12 findings, files read: 19 -->
