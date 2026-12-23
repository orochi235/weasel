## The tool eligibility helper accepts assembled tools and ignores their capabilities
- where: packages/modes/src/eligibility.ts:18 (isToolEligible)
- scenario: Pass an assembled path-creation tool to isToolEligible while text-edit is active. Its id satisfies ToolLike and capabilities is optional, so the call typechecks. The helper reads no tags and reports it eligible even though those same tags under eligibility.capabilities make isContributionEligible reject it.
- evidence: read
- severity: medium
- size: design
- cause: overlapping structural input types with different capability fields
- confidence: sure

## An unknown destination exits the current soft mode before entry fails
- where: packages/modes/src/enterModeOn.ts:19 (enterModeOn)
- scenario: A host calls enterModeOn with a stale custom mode id while path-edit has an open journal. canEnterModeOn accepts it, exitMode commits the journal and clears the target, then enterMode throws on lookup. A rejected destination should leave the current session open.
- evidence: read
- severity: medium
- size: function
- cause: destination validation after closing the source mode
- confidence: sure

## A machine's public registry can switch modes without switching transactions
- where: packages/modes/src/machine.ts:115 (createModeMachine)
- scenario: Enter crop with a target, then call machine.registry.setMode('normal'). Readers now report Normal while the crop target and journal are still active. cancelMode then does nothing because it checks the new mode kind, and enterMode still throws because the old session remains active.
- evidence: read
- severity: medium
- size: design
- cause: machine exposes an independent mode mutation path
- confidence: sure

## A pre-frozen container can leave registered capability patterns mutable
- where: packages/modes/src/frozen.ts:4 (frozen)
- scenario: Register a custom mode with allows set to Object.freeze({ except: exclusions }), where exclusions is an ordinary mutable CapabilityPattern array retained by the host. Push 'path.create' after making an active-mode reader. The reader's compiled matcher keeps allowing it while isToolEligible recompiles the mutated list and denies it, with no registry version change.
- evidence: read
- severity: medium
- size: function
- cause: shallowly frozen containers are skipped during deep freeze
- confidence: sure

## Pattern-shaped capability tags typecheck but can never pass eligibility
- where: packages/modes/src/capabilities.ts:18 (CapabilityTag)
- scenario: An app author puts '*.edit' in a tool's capabilities expecting any edit capability. It typechecks as a tag, but checkCapabilities rejects it and even a mode allowing '*.*' cannot admit it. Wildcards belong to mode patterns and the tool declaration should reject them at its typed boundary.
- evidence: read
- severity: low
- size: design
- cause: tag type also admits mode patterns
- confidence: sure

## Discard skips an undone pre-session edit when an earlier entry was evicted
- where: packages/modes/src/historySession.ts:78 (discard)
- scenario: With historyLimit 2, record A and B, enter an unjournaled soft mode, undo B, then push C and D. D evicts A. Discard undoes C and D, leaving A applied and no undo entries. Restoration starts at A, finds no saved undo for A, and breaks before restoring B, leaving B's pre-session effect missing.
- evidence: read
- severity: medium
- size: function
- cause: restoration assumes an empty undo stack means all original entries were undone
- confidence: sure

## Discard leaves a coalesced session edit applied when its host entry was evicted
- where: packages/modes/src/historySession.ts:112 (restoreTopAtEntry)
- scenario: With historyLimit 1 and coalescing enabled, start with a move, enter an unjournaled soft mode, make a second move of the same target within the window so it coalesces, then make a distinct edit that evicts the merged entry. Discard undoes the distinct edit but leaves the second move applied because the merged entry is off the stack and the session eviction tracker ignores its pre-session id.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionEntries.ts
- size: design
- cause: coalesced additions to a pre-session entry have no eviction recovery path
- confidence: sure

## Discard preserves discarded edits as a branch that can be replayed
- where: packages/modes/src/historySession.ts:69 (discard)
- scenario: Use a branching history, enter an unjournaled soft mode, make one edit and discard. Discard undoes it and calls dropRedo, which keeps the redo future as a branch. Switching to that branch and redoing resurrects the discarded edit.
- evidence: read
- severity: medium
- size: design
- cause: branch-preserving redo retirement used for permanent discard
- confidence: sure

## Discard loses a pre-session redo after a new session edit
- where: packages/modes/src/historySession.ts:21 (beginHistorySession)
- scenario: Undo a move before entering unjournaled path-edit on a linear history, then edit an anchor and discard. The anchor edit is reverted but its push already retired the move's redo entry, which the session never captured. The original redo remains unavailable after discarding.
- evidence: read
- severity: medium
- size: design
- cause: entry snapshot covers only the undo stack
- confidence: sure

## Clearing history while a soft mode is open makes its applied edits survive discard
- where: packages/modes/src/sessionEntries.ts:50 (trackSessionEntries)
- scenario: In an unjournaled soft mode, apply an anchor edit, call the host's history.clear() to clear undo history, then discard. Clear leaves the edited scene in place and drops both the undo entry and the tracker's reference to it, so discard leaves the edit applied.
- evidence: read
- severity: medium
- size: function
- cause: clearing stack bookkeeping also forgets applied session edits
- confidence: sure

## Replacement machines reuse the first render's initial mode and target
- where: packages/modes/src/useModeMachine.ts:28 (useModeMachine)
- scenario: Keep a component mounted while replacing its host history and pass an initial path-edit target from the new scene. The hook constructs a new machine but opens it on the first scene's target. If the replacement mode set also removes the old initial mode, construction throws even when the current initial option names a valid replacement.
- evidence: read
- severity: medium
- size: function
- cause: initialization arguments captured for the component lifetime instead of machine creation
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
