## Switching to an unknown mode closes the current soft mode before throwing
- where: packages/modes/src/enterModeOn.ts:19 (enterModeOn)
- scenario: Enter path-edit with pending journal edits and then pass a stale mode id to enterModeOn. It exits path-edit and commits the edits before the lookup throws. A rejected destination should leave the current mode, target and journal intact.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: destination validated after exit
- confidence: sure

## A shallow-frozen definition can make the cached and live capability gates disagree
- where: packages/modes/src/frozen.ts:4 (frozen)
- scenario: Register a custom mode using Object.freeze({ except: excluded }) as its allows value, keeping a mutable CapabilityPattern[] alias for excluded. Read the active mode once and then add a pattern to excluded. The direct eligibility check compiles the new rules while the active reader keeps the old matcher. Registration promises to freeze the nested array as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shallow freeze mistaken for deep freeze
- confidence: sure

## Discard rebuilds the entry it coalesced into with the wrong undo baseline
- where: packages/modes/src/historySession.ts:121 (reapplyTopAtEntry)
- scenario: A keyed pose edit moves a node from x=0 to x=1 before the mode. In an unjournaled mode a matching edit moves it to x=2 within the coalesce window. Discard returns it to x=1, but the next undo of the rebuilt entry also leaves x=1. The original entry would undo to x=0. The rebuilt batch consists of the last forward operation and its inverse, losing the base operation.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts
- size: design
- cause: reconstruction lacks the original history halves
- confidence: sure

## Discard leaves part of an evicted coalesced edit applied
- where: packages/modes/src/sessionEntries.ts:33 (trackSessionEntries)
- scenario: With a history limit of one, an unjournaled mode moves a node from x=0 to x=1 and then to x=2 in one coalesced entry. Make an unrelated edit that evicts the move and discard the mode. Undo takes back the unrelated edit, but inverting the saved forward move only returns the node to x=1. The discarded mode should return it to x=0.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts, packages/history/src/history.ts
- size: design
- cause: eviction saves the redo half as the undo baseline
- confidence: sure

## Discard cannot take back edits coalesced into an evicted pre-mode entry
- where: packages/modes/src/historySession.ts:112 (restoreTopAtEntry)
- scenario: With a history limit of one, insert text before entering an unjournaled text mode, coalesce typing into that insert, then record a separate edit that evicts the insert. Discard undoes the separate edit and leaves the typed text in place. The coalesced edit was tracked but restoration requires its entry on top, and the eviction tracker excludes that pre-mode id.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionEntries.ts
- size: function
- cause: pre-mode coalescing is tracked separately from eviction
- confidence: sure

## Clearing history makes the open mode forget its applied edits
- where: packages/modes/src/sessionEntries.ts:50 (trackSessionEntries)
- scenario: Make an edit in an unjournaled mode and call history.clear(), which clears entries while leaving the document intact. Discard finds an empty undo stack and no saved evictions, so the mode's edit remains applied.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts
- size: function
- cause: clear drops the only record of applied session edits
- confidence: sure

## Setting the machine's public registry directly can strand its journal
- where: packages/modes/src/machine.ts:34 (ModeMachine)
- scenario: Enter path-edit, then switch to normal through the exposed registry.setMode. Readers report normal while the target and journal remain active. The next enterModeOn sees normal and attempts entry without closing, then enterMode throws because active is still true.
- evidence: read
- severity: medium
- fix: packages/modes/src/registry.ts, packages/modes/src/enterModeOn.ts
- size: design
- cause: public mode setter bypasses machine lifecycle
- confidence: sure

## A replacement mode machine opens with the hook's first render options
- where: packages/modes/src/useModeMachine.ts:28 (useModeMachine)
- scenario: Start on one document with initial path-edit on its selected path, then switch to a new host history and supply initial normal or a new path id. The hook constructs a new machine but passes the first document's initial mode and target. If the replacement modes omit the first mode the render throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: construction options captured for the entire hook lifetime
- confidence: sure

## Failed attachment prevents a later attachment from starting recording
- where: packages/modes/src/machine.ts:141 (attach)
- scenario: A detached machine starts in crop while another journal is open on the same history. Attach throws when history refuses a second journal. After closing the first journal, retry attach. It silently returns because attached was already set, and the crop mode now has no journal to cancel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: attachment flag set before fallible journal creation
- confidence: sure

## Discard saves the discarded edits as a redo branch
- where: packages/modes/src/historySession.ts:69 (discard)
- scenario: Enable branching history, enter an unjournaled soft mode, make an edit and discard. After undoing that edit, discard calls dropRedo, which archives the redo stack as a branch. A history panel can switch to that branch and redo the discarded edit.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts
- size: function
- cause: normal redo retirement preserves branches
- confidence: sure

## Discard loses redo entries that preceded the mode
- where: packages/modes/src/historySession.ts:20 (beginHistorySession)
- scenario: In non-branching history edit A and B, undo B, open an unjournaled soft mode and make edit C. C clears B from redo. Discard removes C and leaves nothing to redo, although B was available on entry. The session snapshots only the undo stack.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts
- size: design
- cause: entry snapshot omits unapplied history
- confidence: sure

## The tool eligibility helper accepts assembled tools and ignores their restrictions
- where: packages/modes/src/eligibility.ts:17 (isToolEligible)
- scenario: Pass an assembled shape tool produced by defineTool to isToolEligible during path-edit. Its id satisfies ToolLike and its tags live under eligibility.capabilities, so the helper returns true while the canvas refuses the tool. The call typechecks even though the function documents that this input needs the contribution gate.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional capability field makes the two input shapes structurally compatible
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
packages/modes/src/registry.ts
packages/modes/src/scopingLayer.ts
packages/modes/src/sessionEntries.ts
packages/modes/src/useModeId.ts
packages/modes/src/useModeMachine.ts

<!-- done: 12 findings, files read: 18 -->
