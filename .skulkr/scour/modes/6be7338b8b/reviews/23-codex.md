## A mode switch throws if an exit listener opens the requested mode first
- where: packages/modes/src/enterModeOn.ts:24 (enterModeOn)
- scenario: Start journaled path edit with an edit, and subscribe to history so it opens text edit on t when path edit commits, as in the machine's reentrant transition test. Call enterModeOn(machine, 'text-edit', 't') as the outer operation. The inner switch finishes during exitMode, then the outer helper calls enterMode again and throws even though the requested mode and target are already active.
- evidence: read
- severity: medium
- fix: packages/modes/src/enterModeOn.ts
- size: function
- cause: eligibility checked before an exit that invokes listeners
- confidence: sure

## A discard requested from a history listener can invert a mode edit twice
- where: packages/modes/src/historySession.ts:108 (discard)
- scenario: In an unjournaled soft mode, record a relative nudge of +1. A one-shot history subscriber requests discardMode when notified of the first discard's undo. History has already undone the +1, but stepBack has yet to pop its record. The nested discard sees that record, cannot undo it from the stack, and applies its inverse as a Discard entry, leaving the document at -1 instead of its entry position.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts, packages/modes/src/machine.ts
- size: function
- cause: reentrant discard operates on a log whose current record is still being processed
- confidence: sure

## A capped history leaves an unbounded set of completed edit IDs in the mode session
- where: packages/modes/src/sessionLog.ts:68 (createSessionLog)
- scenario: Keep an unjournaled mode open with nonbranching history and repeatedly make one edit and undo it. Each pair cancels its log record, and the next edit retires the previous redo entry. The created set nevertheless keeps every ID until the mode closes or the history is restored, including entries neither the log nor history still needs.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionLog.ts
- size: function
- cause: created IDs accumulate after both history and the discard log let them go
- confidence: sure

## Failed hook attachment leaves the host pointing at an abandoned mode machine
- where: packages/modes/src/useModeMachine.ts:43 (useModeMachine)
- scenario: Mount with initial crop on a history that already has an active journal. The effect replaces the host's journal accessor, then attach throws because history refuses the second journal. The effect never returns its cleanup, so the host keeps the accessor for the failed mount even if React unmounts it through an error boundary.
- evidence: read
- severity: medium
- fix: packages/modes/src/useModeMachine.ts
- size: function
- cause: host accessor published before fallible attachment
- confidence: sure

## A nested journal can prevent hook cleanup from clearing the scene accessor
- where: packages/modes/src/useModeMachine.ts:46 (useModeMachine)
- scenario: Unmount the hook while a gesture's nested journal is still open in the mode journal. Detach calls commit, which refuses while that child is active or suspended. The effect cleanup throws before clearing the accessor, leaving the scene wired to the unmounted mode and its history journal still open.
- evidence: read
- severity: medium
- fix: packages/modes/src/useModeMachine.ts, packages/modes/src/machine.ts
- size: design
- cause: unmount assumes that journal settlement succeeds synchronously
- confidence: sure

## Redo restored after discard loses the original selection
- where: packages/modes/src/redoAtEntry.ts:38 (stepOnto)
- scenario: In a scene with nonbranching history, edit a node, select B, then undo so the selection returns to A and the redo entry remembers B. Enter an unjournaled mode, make an edit that retires that redo, and discard. The entry is rebuilt from ops and label, then undone to put it back on redo. Redo applies the edit but restores A instead of B, because the temporary apply and undo supply new selection snapshots.
- evidence: read
- severity: medium
- fix: packages/modes/src/redoAtEntry.ts, packages/modes/src/historySession.ts, packages/history/src/historyTypes.ts
- size: design
- cause: redo reconstruction preserves mutations but loses saved selection metadata
- confidence: sure

## Entering a mode can leave a second journal nested beneath it
- where: packages/modes/src/machine.ts:110 (enterMode)
- scenario: Call enterMode for crop on a scene-backed machine. A one-shot scene subscriber responds to beginJournal's synchronous notification by entering text edit. The second entry still sees open as null, and the scene nests its journal inside crop's. The first entry then overwrites the machine's open mode and journal with crop. Crop's commit refuses the open child, while the machine no longer exposes that child's mode or journal.
- evidence: read
- severity: medium
- fix: packages/modes/src/machine.ts
- size: function
- cause: mode entry has no in-progress state when opening a journal notifies the scene
- confidence: sure

## A strict baseline mode disables every shortcut for entering another mode
- where: packages/modes/src/machine.ts:66 (createModeMachine)
- scenario: Supply an app-defined normal with kind strict, and a soft editing mode with an entry shortcut. The machine accepts the list and starts in normal, but never opens a transaction for normal and ignores commitMode and cancelMode there. canEnterModeOn allows the editing mode, yet createModeShortcutsContribution excludes normal from its source modes because it is strict. The accepted baseline definition needs lifecycle semantics shared by both paths or a validation error.
- evidence: read
- severity: medium
- fix: packages/modes/src/machine.ts, packages/modes/src/registry.ts
- size: design
- cause: baseline state inferred from the id in the machine and from kind in shortcut routing
- confidence: sure

## Validation failure freezes the mode definitions the caller needs to correct
- where: packages/modes/src/registry.ts:39 (createModeRegistry)
- scenario: Build the mode list with two definitions sharing an id. Catch the duplicate-id error, correct the second definition's id, and retry. The assignment throws because createModeRegistry already froze the entire caller-owned list of definitions before detecting the duplicate, even though no registry was returned.
- evidence: read
- severity: low
- fix: packages/modes/src/registry.ts
- size: function
- cause: in-place deep freezing runs before validating the complete mode set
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

<!-- done: 9 findings, files read: 19 -->
