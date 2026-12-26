## Discard can leave the first value of an evicted coalesced edit in the document

- where: packages/modes/src/historySession.ts:20 (takenBack)
- scenario: In an unjournaled soft mode over a one-entry history, change x from 0 to 1 and then to 2 in the same coalescing window, then edit y so the x entry is evicted. Discard should restore x to 0. The fallback inverts the reconstructed entry, so it replays the base operations and their inverses as a cancelling pair and leaves the inverse of the last x operation, which restores x to 1.
- evidence: read
- severity: high
- fix: packages/modes/src/sessionLog.ts
- size: function
- cause: synthetic replay uses the forward half's inverses for undo
- confidence: sure

## Discarding one edit can evict an untouched history branch

- where: packages/modes/src/redoAtEntry.ts:53 (restore)
- scenario: With branching enabled and a history limit of two, start with one applied entry and two stored one-entry branches off it. Make one edit in an unjournaled soft mode, then discard. Undo puts the edit on redo. The redo restorer calls dropRedo, which saves the edit as a third branch and immediately evicts the oldest original branch to enforce the cap. The session drops its own branch afterward, leaving one original branch where two should still be available.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts
- size: function
- cause: discarded edits count against the branch cap before cleanup
- confidence: sure

## Unjournaled modes accumulate IDs of edits history can no longer reach

- where: packages/modes/src/sessionLog.ts:40 (createSessionLog)
- scenario: With a capped, nonbranching history, leave an unjournaled path-edit mode open and repeatedly make an anchor edit, undo it, and make another. History retires each old redo entry, and the undo removes each edit's record from the session log. The created set still holds an ID for every edit until the mode closes, so memory grows with edits that neither history nor discard can reach.
- evidence: read
- severity: low
- size: function
- cause: created IDs survive eviction after their log records are gone
- confidence: sure

## Discarding a coalesced edit can restore an older selection

- where: packages/modes/src/historySession.ts:100 (takeBackRest)
- scenario: With selection tracking enabled, edit a node while A is selected, select B, enter an unjournaled soft mode, and coalesce another change into that edit. Discard undoes the merged entry, which restores A, then builds a replacement by applying document ops from the current selection. The fallback never returns the live selection to B, the selection at mode entry.
- evidence: read
- severity: medium
- size: design
- cause: fallback recreates document operations without preserving selection state
- confidence: sure

## Closing a mode during attachment can leave an active journal in normal mode

- where: packages/modes/src/machine.ts:150 (attach)
- scenario: Attach a machine that starts in crop on a scene. A scene subscriber responds to the scene's journal-open notification by cancelling crop, for example after checking its target. The scene has already opened the journal, but beginJournal has yet to return it to the machine. The cancel finds no journal and switches the registry to normal. On return, the attachment installs the crop journal in the machine anyway, so subsequent edits can go into a transaction with no open mode to close it.
- evidence: read
- severity: high
- size: function
- cause: journal creation reports to subscribers before the mode machine installs the journal
- confidence: sure

## An open child journal prevents the React hook from releasing its host on unmount

- where: packages/modes/src/useModeMachine.ts:44 (useModeMachine)
- scenario: Start crop with the hook, open an editing journal inside the mode's journal, and unmount the component while the child is open. The parent commit in detach throws because the child still exists. Cleanup aborts before clearing the host accessor, so the surviving scene can still route edits into the unmounted mode's transaction.
- evidence: read
- severity: high
- fix: packages/modes/src/machine.ts
- size: design
- cause: one-shot effect cleanup uses a detach operation that can require retry
- confidence: sure

## A first layout effect can write outside the initial strict mode's transaction

- where: packages/modes/src/useModeMachine.ts:40 (useModeMachine)
- scenario: Mount with initial crop and apply a page change from a layout effect when the mode ID reads crop. The machine starts detached and the hook installs the accessor and begins recording in a passive effect after that edit. Cancelling crop leaves the page change on the main history instead of reversing it.
- evidence: read
- severity: medium
- size: design
- cause: initial mode is exposed before the hook attaches it to history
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

<!-- done: 7 findings, files read: 19 -->
