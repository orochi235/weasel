## A shallow-frozen mode can change its capabilities after registration
- where: packages/modes/src/frozen.ts:4 (frozen)
- scenario: Register a mode with `allows: Object.freeze({ except: exclusions })` and retain the mutable `exclusions` array. Push `path.edit` into it after reading the active mode. Direct eligibility now bars the tag while the cached active-mode reader still allows it because the registry version never changed.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: shallow freeze treated as recursive freeze
- confidence: sure

## The machine exposes a mode switch that bypasses the transaction
- where: packages/modes/src/machine.ts:34 (ModeMachine)
- scenario: Enter crop through the machine, edit through its journal, then call the exposed `machine.registry.setMode('normal')`. The UI sees Normal but the crop journal still receives edits. `cancelMode()` now returns because Normal is soft, and another `enterMode` throws because the internal active flag is still set.
- evidence: read
- severity: medium
- fix: packages/modes/src/registry.ts
- size: design
- cause: public registry mutation bypasses lifecycle
- confidence: sure

## Entering an unavailable mode closes the current soft session
- where: packages/modes/src/enterModeOn.ts:21 (enterModeOn)
- scenario: An app configures path edit but omits crop, and a command calls `enterModeOn(machine, 'crop', target)` during path edit. The helper commits and exits path edit before looking up crop and throwing. A failed lookup should leave the existing session open.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: target mode validated after exiting current mode
- confidence: sure

## The React hook accepts a detached option it always ignores
- where: packages/modes/src/useModeMachine.ts:14 (UseModeMachineOptions)
- scenario: Mount the hook with `initial: 'crop', detached: true` to delay recording until an explicit attach. The hook unconditionally attaches in its effect, so subsequent crop edits go into a journal. The hook's options should exclude the lifecycle field it owns or honor it.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: hook inherits an option it overrides
- confidence: sure

## Discard loses redo entries that existed before mode entry
- where: packages/modes/src/historySession.ts:20 (beginHistorySession)
- scenario: Undo a drawing edit, enter unjournaled path edit, make an anchor edit, then discard. The anchor edit's push retires the old redo stack. Discard takes back the anchor edit but the drawing edit stays unavailable to redo, even though it was available on entry.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts
- size: design
- cause: entry snapshot tracks undo only
- confidence: sure

## A mode edit coalesced into an evicted pre-mode entry survives discard
- where: packages/modes/src/historySession.ts:113 (restoreTopAtEntry)
- scenario: With a history limit of one, insert text and open unjournaled text edit. Type into the insert's keyed entry, then make a separate edit that evicts that entry. Discard undoes the separate edit. The inserted text still contains the typing from the mode because the original entry is absent from the undo stack and eviction tracking only follows session-created ids.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionEntries.ts
- size: design
- cause: pre-mode coalesce restoration requires the original entry on stack
- confidence: sure

## Discard only partly reverses an evicted coalesced session edit
- where: packages/modes/src/sessionEntries.ts:34 (trackSessionEntries)
- scenario: In unjournaled path edit with a capped history, make two rapid keyed position changes from A to B to C that coalesce, then enough separate edits to evict the coalesced entry. Discard leaves the position at B. The tracked forward half is the B-to-C op, while normal undo uses the A-to-B base op and reaches A.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts
- size: function
- cause: eviction reversal uses redo ops instead of the original undo half
- confidence: sure

## Restoring a coalesced pre-mode edit can give it the wrong undo
- where: packages/modes/src/historySession.ts:123 (reapplyTopAtEntry)
- scenario: A keyed position edit moves A to B before mode entry and a rapid mode edit coalesces a B-to-C move into it. Discard undoes to A, replays B-to-C and then C-to-B, landing at B. The new undo reverses those two ops and ends at B again. The original undo would have returned to A.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts
- size: design
- cause: reconstruction ignores the original undo half
- confidence: sure

## A branching history can redo edits discarded from a soft mode
- where: packages/modes/src/historySession.ts:69 (discard)
- scenario: Use unjournaled path edit on a history configured with `branching: true`. Make an edit and discard. Discard undoes it, but `dropRedo` retires it as a kept branch. Switching to the branch and redoing reapplies the discarded edit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: branch-preserving redo retirement used for discard
- confidence: sure

## A commit observer sees the closed journal as still active
- where: packages/modes/src/machine.ts:74 (settle)
- scenario: Subscribe to the parent history to apply a follow-up scene edit when a crop commits. The journal closes before the parent emits its push, but the machine accessor still returns that closed journal throughout the callback. When the host routes the edit through that accessor, the journal rejects it instead of the edit reaching history.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: active journal cleared after synchronous commit notification
- confidence: likely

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

<!-- done: 10 findings, files read: 18 -->
