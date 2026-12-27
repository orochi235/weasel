## Hidden siblings make an inferred modal lose its keyboard protection
- where: packages/gestures/src/ui/modal.ts:66 (isHidden)
- scenario: A portaled ARIA dialog omits aria-modal and makes the page wrapper inert. The body also contains an inactive panel marked with the HTML hidden attribute. With no canvas passed, hiddenOutside treats the inactive panel as visible and returns false. A page-level shortcut can run while focus is in the dialog even though there is no interactive content outside it. The same check affects an aria-hidden canvas beside the dialog.
- evidence: read
- severity: medium
- size: function
- cause: background visibility ignores the HTML hidden attribute
- confidence: sure

## Phase alternatives that cover both states gain precedence as a constraint
- where: packages/gestures/src/ui/specificity.ts:75 (phaseRank)
- scenario: Register two otherwise identical key bindings, first one without a phase and then one with [{ channel: 'rect', phase: 'initial' }, { channel: 'rect', phase: 'engaged' }]. Both match for every engagement context, since a named channel is either engaged or initial. The latter gets phase rank 2 and wins instead of falling back to registration order. The same happens with a single { channel: 'rect', phase: '*' } atom, which also matches every context but ranks 1.
- evidence: read
- severity: medium
- size: function
- cause: rank counts atom fields without checking their combined coverage
- confidence: sure

## Releasing the pressing button while another stays down leaves a stepper repeating
- where: packages/gestures/src/ui/pointerEnd.ts:23 (onPointerEnd)
- scenario: Hold a NumberField stepper with the primary mouse button, press secondary, then release primary while secondary is still down. The browser reports the button change as pointermove with buttons=2. onPointerEnd waits for all buttons to clear and the stepper continues repeating after its pressing button was released. The drag pointer session already treats disappearance of the original buttons as a missed release.
- evidence: read
- severity: medium
- size: line
- cause: missed-release check tests all buttons instead of the original mask
- confidence: sure

## Case-insensitive shortcuts distinguish Greek sigma from its lowercase final form
- where: packages/gestures/src/ui/match.ts:73 (matchKey)
- scenario: Declare { kind: 'key', key: 'Σ' } and press the dedicated lowercase final sigma key on a Greek layout. The event reports ς, while lowercasing Σ yields σ. The documented case-insensitive match misses a normal lowercase form of the declared key.
- evidence: read
- severity: low
- size: function
- cause: lowercase equality is weaker than Unicode caseless matching
- confidence: sure

## The physical-key option promises a modifier-independent match that it does not provide
- where: packages/gestures/src/ui/spec.ts:100 (KeySpec.code)
- scenario: Follow the code documentation with { kind: 'key', key: ']', code: 'BracketRight' } and hold Shift while pressing that key on a US layout. The code matches but matchSpec still rejects the held Shift, as strict modifier matching requires. The option's documentation promises the binding holds whatever a held modifier makes it type and should explain that mods still have to allow the held modifier. KeyHeldSpec inherits this description.
- evidence: read
- severity: low
- size: line
- cause: documentation conflates physical-key identity with complete gesture match
- confidence: sure

## A second pointer's secondary press discards the first pointer's pending native menu
- where: packages/gestures/src/ui/nativeMenus.ts:51 (nativeMenus)
- scenario: A mouse secondary release records a pending native menu. Before that menu arrives, a pen makes a secondary barrel-button press, and the native menu then arrives naming the mouse pointer. pressed clears the mouse release even though the pen has a different pointer ID, so take returns false and the dispatcher can open a second menu for the mouse press. Two releases also overwrite each other before either menu is taken.
- evidence: read
- severity: low
- size: function
- cause: one pending release slot shared by independent pointers
- confidence: likely

## Canvas arrow bindings can intercept a focused tab's navigation
- where: packages/gestures/src/ui/keyOwner.ts:108 (focusedControlOwnsKey)
- scenario: Focus a PageTabs tab and press an unmodified ArrowRight while a window-capture canvas dispatcher can run an ArrowRight binding. The guard reserves Enter and Space for the tab but admits ArrowRight. The canvas action can prevent the key before the tab list navigates, even though the tab list owns this arrow. The same guard already reserves native select and radio navigation.
- evidence: read
- severity: medium
- size: function
- cause: tab ownership only checks activation keys
- confidence: likely

## Context-menu modifier requirements are ignored on the native menu path
- where: packages/gestures/src/ui/spec.ts:170 (ContextMenuSpec)
- scenario: Bind a plain context menu and a different one with mods.shift=true, then Shift-right-click in Chromium where no secondary drag binding takes the press. The native contextmenu channel omits the DOM modifier flags, so matchSpec accepts the plain binding and rejects the shifted one. A menu synthesized from a tracked secondary press receives its original flags, so adding a secondary drag binding changes the result of the same click.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
- size: line
- cause: native contextmenu event projection drops modifier flags
- confidence: sure

## Files read

packages/gestures/src/ui/keyLegendsFromShortcut.ts
packages/gestures/src/ui/keyLetter.ts
packages/gestures/src/ui/keyOwner.ts
packages/gestures/src/ui/keySugar.ts
packages/gestures/src/ui/match.ts
packages/gestures/src/ui/matchTarget.ts
packages/gestures/src/ui/modal.ts
packages/gestures/src/ui/nativeMenus.ts
packages/gestures/src/ui/ownElements.ts
packages/gestures/src/ui/phase.ts
packages/gestures/src/ui/platform.ts
packages/gestures/src/ui/pointerEnd.ts
packages/gestures/src/ui/pressButton.ts
packages/gestures/src/ui/releaseListeners.ts
packages/gestures/src/ui/spec.ts
packages/gestures/src/ui/specificity.ts
packages/gestures/src/ui/stylus.ts
packages/gestures/src/ui/usLayout.ts

<!-- done: 8 findings, files read: 18 -->
