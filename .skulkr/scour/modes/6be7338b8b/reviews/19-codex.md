## Failed React attachment leaves the host's journal accessor installed

- where: packages/modes/src/useModeMachine.ts:41 (useModeMachine)
- scenario: Mount the hook with initial mode crop while the host history already has an open journal. The effect installs the machine's accessor, then attach throws because the history refuses a second journal. React receives no cleanup for that effect, leaving the host pointing to the failed machine after error recovery. The hook should install its accessor only after attachment succeeds, or restore the host wiring on failure.
- evidence: read
- severity: medium
- fix: packages/modes/src/useModeMachine.ts
- size: function
- cause: host wiring precedes fallible attachment
- confidence: sure

## A mode switch can lose its requested target to a synchronous listener

- where: packages/modes/src/enterModeOn.ts:23 (enterModeOn)
- scenario: While path-edit is open, a tool requests text-edit. A registry subscriber reacts to the intermediate normal mode by opening crop, which is allowed from a normal-mode callback. The outer switch proceeds to enter text-edit and throws because crop is active. The switch needs a defined outcome when the exit notification changes the active mode.
- evidence: read
- severity: medium
- fix: packages/modes/src/enterModeOn.ts, packages/modes/src/machine.ts
- size: design
- cause: mode eligibility goes stale between exit and entry
- confidence: sure

## Discard can evict an unrelated alternate future from bounded history

- where: packages/modes/src/historySession.ts:115 (discard)
- scenario: Use branching history limited to one kept branch entry. Make an edit, undo it, and call dropRedo to keep it as an alternate future. Enter an unjournaled soft mode, make one edit, and discard. Undo puts the mode edit on redo, and redo restoration retires it into a kept branch. That evicts the preexisting alternate before discard drops the temporary branch. The original alternate should survive.
- evidence: read
- severity: medium
- fix: packages/modes/src/redoAtEntry.ts, packages/history/src/history.ts, packages/history/src/forks.ts
- size: design
- cause: discarded edits consume branch capacity before removal
- confidence: sure

## A listener that refills the undo stack can make discard invert an edit twice

- where: packages/modes/src/historySession.ts:46 (step)
- scenario: An unjournaled soft mode records an additive edit of +1. A supported synchronous history observer reacts once to the discard's undo by recording an independent +10 edit. Undo removes the +1, and the push puts the undo depth back where it was. Discard mistakes that depth for a failed undo and records an additional -1. The expected value is 10, and the actual value is 9.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts
- size: function
- cause: aggregate stack depth stands in for the result of one undo
- confidence: sure

## An unjournaled session retains IDs of permanently evicted edits

- where: packages/modes/src/sessionLog.ts:64 (note)
- scenario: With bounded nonbranching history, stay in one unjournaled soft mode and repeatedly edit, undo, and replace the edit. Each undo cancels the corresponding log record, and each replacement permanently evicts the old redo. The created set still grows once per replacement for the entire mode even though the document delta and history stay bounded.
- evidence: read
- severity: low
- fix: packages/modes/src/sessionLog.ts
- size: function
- cause: created-entry tracking never forgets unreachable entries
- confidence: sure

## Rebuilding an evicted redo entry loses its recorded selection

- where: packages/modes/src/redoAtEntry.ts:37 (stepOnto)
- scenario: In nonbranching history with selection tracking, make an edit, select a different node, and undo so the entry remembers that selection for redo. Enter an unjournaled soft mode, make a new edit that retires the redo entry, and discard. Restoration replays the old ops with applyOps, which captures fresh selections. Redoing the rebuilt entry no longer restores the selection saved with the original.
- evidence: read
- severity: medium
- fix: packages/modes/src/redoAtEntry.ts, packages/modes/src/historySession.ts, packages/history/src/historyTypes.ts
- size: design
- cause: redo restoration rebuilds entries from ops and labels alone
- confidence: sure

## Unmount over an open child journal leaves the mode attached

- where: packages/modes/src/useModeMachine.ts:44 (useModeMachine)
- scenario: Mount the hook, enter crop, open a child journal through getActiveJournal().beginJournal(), then remove the hook's owner while the child is still open. Detach tries to commit the parent, which rejects the open child. Cleanup exits before clearing the host accessor, and the host still has the mode's journal open after unmount.
- evidence: read
- severity: medium
- fix: packages/modes/src/useModeMachine.ts, packages/modes/src/machine.ts
- size: design
- cause: cleanup assumes detach can close the journal
- confidence: sure

## An initial mode misses edits made by a child on mount

- where: packages/modes/src/useModeMachine.ts:40 (useModeMachine)
- scenario: A component uses the hook with initial crop and renders a child that reads the mode and applies a scene edit in its mount effect. The child sees crop on the first render, but its effect runs before the parent's passive effect attaches the machine and installs the accessor. The edit goes directly to history and cancelling crop leaves it in the document.
- evidence: read
- severity: medium
- fix: packages/modes/src/useModeMachine.ts
- size: design
- cause: the initial mode is exposed before its recording is ready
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

<!-- done: 8 findings, files read: 19 -->
