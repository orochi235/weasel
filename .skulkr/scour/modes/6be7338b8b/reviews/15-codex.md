## A failed target switch closes the current soft mode
- where: packages/modes/src/enterModeOn.ts:23 (enterModeOn)
- scenario: While editing text, a caller passes a mode id removed from its configuration. The helper exits and commits the text session before the machine rejects the unknown id. The failed switch should preserve the open session.
- evidence: read
- severity: medium
- fix: packages/modes/src/enterModeOn.ts
- size: line
- cause: destination lookup happens after exit
- confidence: sure

## The machine exposes a mode switch that bypasses its transaction state
- where: packages/modes/src/machine.ts:34 (ModeMachine)
- scenario: A caller invokes machine.registry.setMode('path-edit') on a normal machine. The registry reports path-edit while the machine has no active target or journal, and leaveMode does nothing because the machine still considers itself inactive.
- evidence: read
- severity: medium
- fix: packages/modes/src/machine.ts, packages/modes/src/registry.ts
- size: design
- cause: public registry permits writes outside the machine
- confidence: sure

## Discard leaves edits folded into an evicted pre-session entry
- where: packages/modes/src/historySession.ts:112 (restoreTopAtEntry)
- scenario: With a history cap of one, insert a text node, enter an unjournaled soft mode, coalesce an edit into the insert, then push a separate edit that evicts the insert. Discard undoes the separate edit, but the insert is no longer on top and its id predates the session tracker, so the coalesced text remains.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts
- size: function
- cause: rollback of the pre-session coalesce requires its entry to remain reachable
- confidence: sure

## Discard only partially reverses an evicted replacement-coalesced edit
- where: packages/modes/src/sessionEntries.ts:34 (trackSessionEntries)
- scenario: In an unjournaled mode with a cap of one and an enabled op coalesce window, two keyed swaps change a property from A to B and B to C. Push a separate edit to evict the coalesced entry. Discard inverts only the forward swap C to B, leaving B instead of A.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionEntries.ts, packages/history/src/historyTypes.ts
- size: design
- cause: tracking only the forward half of a coalesced entry
- confidence: sure

## Restoring a previously coalesced entry changes what undo does
- where: packages/modes/src/historySession.ts:93 (discard)
- scenario: Before entering an unjournaled mode, keyed swaps A to B and B to C coalesce into one undo step from C to A. Inside the mode, undo that step and make a new edit, dropping its redo. Discard reapplies the old entry's forward swap and restores C, but the reconstructed entry undoes to B instead of A.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts, packages/history/src/historyTypes.ts
- size: design
- cause: rebuilding history entries from redo ops alone
- confidence: sure

## A redo made in a mode survives discard after eviction
- where: packages/modes/src/sessionEntries.ts:16 (trackSessionEntries)
- scenario: In a history capped at one, undo a nudge before entering an unjournaled mode. Redo it inside the mode, then push a separate edit that evicts the nudge. Discard reverses the separate edit but leaves the nudge applied. The nudge was unapplied at entry and its old id excludes it from eviction tracking.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts
- size: function
- cause: session membership inferred solely from entry creation id
- confidence: sure

## A shallow-frozen definition can change eligibility behind the active-mode cache
- where: packages/modes/src/frozen.ts:4 (frozen)
- scenario: Register a definition with an Object.freeze-wrapped allows object containing a caller-owned except array. Read it through createActiveModeReader, then append an exclusion to that array. eligibleForMode sees the exclusion while the cached reader allows the tag. Registry registration promises to freeze nested values in place.
- evidence: read
- severity: medium
- fix: packages/modes/src/frozen.ts
- size: function
- cause: traversal stops at shallow-frozen parents
- confidence: sure

## The hook reuses an obsolete initial mode when it builds a replacement machine
- where: packages/modes/src/useModeMachine.ts:28 (useModeMachine)
- scenario: Replace a document and its modes list, removing the old initial mode and supplying a valid new initial mode in the same render. The hook builds a new machine with the first render's initial id and throws during render. A new machine should use the initial options from the render that creates it.
- evidence: read
- severity: medium
- fix: packages/modes/src/useModeMachine.ts
- size: function
- cause: initial options captured for hook lifetime instead of machine lifetime
- confidence: sure

## The hook accepts a detached option it cannot honor
- where: packages/modes/src/useModeMachine.ts:13 (UseModeMachineOptions)
- scenario: A caller provides detached: true to open a mode while withholding recording until an explicit attach. The hook accepts the option and attaches automatically after mount, recording edits immediately. The hook needs either to honor the option or exclude it from its public type.
- evidence: read
- severity: low
- fix: packages/modes/src/useModeMachine.ts
- size: design
- cause: hook options inherit an overridden machine option
- confidence: sure

## The targeted-entry predicate promises a change for normal to normal
- where: packages/modes/src/enterModeOn.ts:9 (canEnterModeOn)
- scenario: A caller builds a mode menu from the registry and checks canEnterModeOn(machine, 'normal', selectedId) while normal is active. The predicate enables a command whose execution does nothing because enterMode ignores normal.
- evidence: read
- severity: low
- fix: packages/modes/src/enterModeOn.ts
- size: line
- cause: normal source accepted before checking the destination
- confidence: sure

## The tool eligibility helper accepts assembled tools and ignores their capabilities
- where: packages/modes/src/eligibility.ts:17 (isToolEligible)
- scenario: A caller uses isToolEligible on an assembled drawing tool while path-edit is active. The assembled Tool structurally satisfies ToolLike via its id and stores its tags in eligibility.capabilities. The helper accepts it and returns true for a tool whose create capability is barred.
- evidence: read
- severity: low
- fix: packages/modes/src/eligibility.ts
- size: design
- cause: structural type admits a second capability location that the function ignores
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

<!-- done: 11 findings, files read: 18 -->
