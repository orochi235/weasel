## An unknown destination closes the current soft mode before throwing
- where: packages/modes/src/enterModeOn.ts:22 (enterModeOn)
- scenario: While editing a path, call enterModeOn with an id from a mode catalog that the current machine does not mount. The helper commits the path edit and switches to normal before enterMode throws for the missing id. An invalid destination should leave the current transaction open.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: destination lookup after exit
- confidence: sure

## The entry predicate promises a transition when normal is already active
- where: packages/modes/src/enterModeOn.ts:9 (canEnterModeOn)
- scenario: Pass the registered normal id and a selected node id while in normal. The predicate returns true, but the paired command does nothing because enterMode immediately returns for normal.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: predicate ignores reserved destination
- confidence: sure

## The machine's writable registry can strand a strict transaction
- where: packages/modes/src/machine.ts:115 (createModeMachine)
- scenario: Enter crop and make an edit, then use the exposed registry's setMode to select normal. The journal and target remain open, cancelMode refuses to cancel because normal is soft, and entering crop again throws because the private active flag is still true.
- evidence: read
- severity: medium
- fix: packages/modes/src/registry.ts
- size: design
- cause: public mutation bypasses lifecycle
- confidence: sure

## A shallow-frozen mode subtree leaves live capability patterns mutable
- where: packages/modes/src/frozen.ts:4 (frozen)
- scenario: Register a mode with allows set to Object.freeze({ except }) where except is a mutable array retained by the caller. After creating an active-mode reader, append text.edit to except. Fresh eligibility checks deny text.edit, while the active-mode reader still allows it at the same version.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: shallow freeze mistaken for recursive freeze
- confidence: sure

## An assembled tool bypasses capability checks through the tool predicate
- where: packages/modes/src/eligibility.ts:17 (isToolEligible)
- scenario: Pass an assembled anchors tool to isToolEligible in normal mode. Its id satisfies ToolLike and its tags live in eligibility.capabilities, so the predicate returns true while isContributionEligible returns false for the same tool.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: structurally overlapping inputs with different tag locations
- confidence: sure

## Discard leaves edits that coalesced into an evicted entry from before the mode
- where: packages/modes/src/historySession.ts:113 (restoreTopAtEntry)
- scenario: In a history capped at one entry, insert text, enter unjournaled text edit, and fold a text edit into the insert using the same recordEntry key. Push a separate edit that evicts the insert. Discard undoes the separate edit but leaves the text change because the insert can no longer be reached and its id was never classified as a session entry.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionEntries.ts
- size: design
- cause: coalesced delta tracked only while the original entry is reachable
- confidence: sure

## Discard leaves a redo from before the mode applied when it falls off capped history
- where: packages/modes/src/sessionEntries.ts:16 (trackSessionEntries)
- scenario: With a one-entry history, undo a move, enter an unjournaled soft mode, redo the move, then make a separate edit that evicts the move. Discard undoes the newer edit and leaves the move applied. The move was undone at entry and should be undone again.
- evidence: read
- severity: medium
- fix: packages/modes/src/historySession.ts
- size: design
- cause: ownership inferred from new ids alone
- confidence: sure

## Discarded edits remain reachable on alternate history branches
- where: packages/modes/src/historySession.ts:66 (discard)
- scenario: With branching history enabled, make edit A in an unjournaled mode, undo A, then make edit B. A becomes an alternate branch. Discard removes B from redo, but the user can still switch to A's branch and redo the discarded edit.
- evidence: read
- severity: medium
- fix: packages/modes/src/sessionEntries.ts
- size: design
- cause: discard only scans the current redo path
- confidence: sure

## Clearing history mid-mode makes already-applied edits survive discard
- where: packages/modes/src/sessionEntries.ts:50 (trackSessionEntries)
- scenario: Move an anchor in unjournaled path edit, clear undo history while keeping the document open, then discard the mode. The move remains applied because clear empties both the undo stack and the session's copy of the applied ops.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: clearing retention also forgets the session's applied edits
- confidence: sure

## The React hook accepts detached but always attaches
- where: packages/modes/src/useModeMachine.ts:14 (UseModeMachineOptions)
- scenario: Mount useModeMachine with initial crop and detached true so the host can decide when to start recording. The effect opens a journal immediately. The option is accepted via the machine options type and has no effect.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: hook exposes an option it overrides
- confidence: sure

## A failed attach marks the machine attached and prevents retry
- where: packages/modes/src/machine.ts:141 (attach)
- scenario: Create a detached machine initially in crop while a separate journal is open on its history. Attach throws because beginJournal refuses a second open journal. Commit the other journal and retry attach. The retry returns immediately and crop still has no journal.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: attachment flag set before recording succeeds
- confidence: sure

## A failed detach prevents cleanup after a nested journal closes
- where: packages/modes/src/machine.ts:146 (detach)
- scenario: Open crop, start a nested journal through getActiveJournal, and call detach. The parent commit throws while the child is open. Close the child and retry detach. The retry returns immediately and leaves the parent journal open on history, where it blocks ordinary undo and redo.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: attachment flag cleared before settlement succeeds
- confidence: sure

## A replacement history reopens the first render's initial mode and target
- where: packages/modes/src/useModeMachine.ts:28 (useModeMachine)
- scenario: Mount a scene in path edit on node A, then switch the component to another scene and pass initial normal, or an initial target in the new scene. The hook creates a new machine over the new history but opens path edit on A using the first render's options. Its documentation says the initial options are read when the machine is made.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: initial options captured for the component lifetime
- confidence: sure

## Mode entry accepts targets that cannot produce a binding
- where: packages/modes/src/modeDefinition.ts:34 (ModeEntry)
- scenario: Declare a group-edit mode with entry { shortcut: 'Enter', targets: ['group'] } and mount createModeTriggersContribution. The definition type accepts the targets, but the trigger builder ignores them without trigger: 'double-click-target'. The type can require the trigger whenever targets are supplied.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: dependent entry fields typed as independent options
- confidence: sure

## The default-tool comment promises a fallback for leaving keys that lack one
- where: packages/modes/src/modeDefinition.ts:70 (ModeDefinitionFields)
- scenario: In path edit with Sand active and Anchors mounted as the default, press the configured discard chord. The documentation says the leaving key returns to Anchors first, but createModeShortcutsContribution only does that for exit and cancel, so discard runs immediately. The same mismatch applies to a strict mode's commit chord with a custom default tool.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: shortcut documentation omits role-specific behavior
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

<!-- done: 15 findings, files read: 18 -->
