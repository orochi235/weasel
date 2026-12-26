## A registry listener can interrupt a soft-mode switch and make it throw
- where: packages/modes/src/enterModeOn.ts:24 (enterModeOn)
- scenario: With path-edit open, request text-edit. The intermediate exit publishes normal to registry subscribers. A subscriber that enters another mode when normal becomes active succeeds, then the original call throws because that mode is already open. The requested switch needs a defined ordering with subscriber-triggered transitions.
- evidence: read
- severity: low
- fix: packages/modes/src/machine.ts
- size: design
- cause: intermediate mode notification splits the transition
- confidence: sure

## Discard can undo an unrelated entry installed by history restore
- where: packages/modes/src/historySession.ts:60 (stepBack)
- scenario: In an unjournaled soft mode, make the first edit on a fresh history. Replace the history with a serialized snapshot from another scene whose undo tip also has id 1. The restore handler leaves the old edit record intact. Discard compares the ids and calls undo on the replacement entry, applying its inverse and dropping the old record without reversing the original edit. Only the original record's ops should be used when its stack entry has been replaced.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionLog.ts
- size: design
- cause: entry ids compared across history replacements
- confidence: sure

## Rebuilding the entry redo stack loses selection snapshots
- where: packages/modes/src/historySession.ts:69 (push)
- scenario: On a nonbranching scene history, undo a node edit from selection B back to selection A, enter an unjournaled soft mode, and edit. The edit retires the original redo entry. Discard rebuilds that entry with applyOps, which samples the current selection and receives only the original label and ops. Redoing the restored entry now restores the replacement entry's selection instead of B, even when the edit itself was restored correctly.
- evidence: read
- severity: medium
- fix: packages/modes/src/redoAtEntry.ts, packages/history/src/historyTypes.ts, packages/history/src/entryOps.ts
- size: design
- cause: redo reconstruction omits selection metadata
- confidence: sure

## A discard called from an undo notification can take back the same edit twice
- where: packages/modes/src/historySession.ts:46 (step)
- scenario: Make a reversible relative move in an unjournaled mode. Register a one-shot history subscriber that also calls discardMode when the history changes. During discard, the undo moves the entry and notifies before step removes its log record. The nested discard still sees that record. With the entry off the undo stack it runs the fallback inverse, moving the object back a second time.
- evidence: read
- severity: medium
- fix: packages/modes/src/machine.ts
- size: function
- cause: discard permits synchronous reentry before consuming its record
- confidence: sure

## An attach notification can leave normal mode holding a transaction
- where: packages/modes/src/machine.ts:78 (record)
- scenario: Create a detached machine with a scene history and initial crop. A scene subscriber calls leaveMode when attach opens the journal. Scene history publishes from beginJournal before returning the journal. leaveMode sees the open crop but no activeJournal yet, switches to normal, and returns. The original attach then stores the crop journal with no open mode. The scene can keep routing edits to that journal while the machine's leaveMode does nothing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: journal opening publishes before machine state is ready
- confidence: sure

## Unmount leaves the scene accessor installed when a nested journal blocks commit
- where: packages/modes/src/useModeMachine.ts:44 (useModeMachine)
- scenario: Mount the hook, enter crop, and open a child journal from the mode's journal. Unmount while the child is still open. The parent's commit throws, detach deliberately leaves the machine attached for retry, and React cleanup never reaches the call that clears the scene accessor. The scene retains the machine and routes later edits to the still-open transaction even after the child closes.
- evidence: read
- severity: medium
- fix: packages/modes/src/machine.ts
- size: design
- cause: effect cleanup has no recovery when detach refuses
- confidence: sure

## Rerendering with an equivalent host wrapper commits an open mode
- where: packages/modes/src/useModeMachine.ts:47 (useModeMachine)
- scenario: Pass an inline ModeMachineHost object with the same history and the same bound accessor setter on each render. Open crop and make an edit. An unrelated rerender changes the host object's identity, so the cleanup commits the edit and setup opens a fresh journal for the same crop. Cancel now leaves that edit applied. The recording lifetime should follow the history and accessor endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: effect depends on wrapper identity
- confidence: sure

## An unjournaled session retains ids after history permanently forgets them
- where: packages/modes/src/sessionLog.ts:68 (note)
- scenario: Keep a soft mode open on a capped nonbranching history. Repeatedly make a separate edit, undo it, and start a different edit. Each undo removes its matching applied record and each new edit permanently retires the prior redo, yet created retains every id until the mode closes. Even with a bounded history and a net log of at most one record, bookkeeping grows with total edits.
- evidence: read
- severity: low
- fix: packages/modes/src/historySession.ts
- size: design
- cause: session bookkeeping never retires unreachable ids
- confidence: sure

## Capability noun edits bypass registry invalidation and can desynchronize the key
- where: packages/modes/src/nouns.ts:58 (registerCapabilityNoun)
- scenario: Register an app noun and change its label on the object passed to registerCapabilityNoun, or on the mutable CapabilityNoun returned by capabilityNounOf. A direct reader sees the new label, but subscribers and version-based readers see no registry change. Changing the name through the same reference leaves the old registry key pointing to a value whose name is now different.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutable registry values exposed by reference
- confidence: sure

## An earlier history observer can discard a mode before its latest edit is logged
- where: packages/modes/src/historySession.ts:33 (beginHistorySession)
- scenario: A host installs a history observer that discards the active mode when a push invalidates its target. The observer was registered at startup, before the mode opened. In an unjournaled soft mode, a push that invalidates the target changes the document and invokes that observer first. Discard sees an empty session log and closes the mode, unsubscribing the logger before its turn. The push stays applied even though the mode was discarded.
- evidence: read
- severity: medium
- fix: packages/history/src/versionClock.ts
- size: design
- cause: rollback depends on observer delivery order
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

<!-- done: 10 findings, files read: 19 -->
