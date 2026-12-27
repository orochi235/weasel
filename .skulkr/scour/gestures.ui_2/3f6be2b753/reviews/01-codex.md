## German Mac Option+L cannot match an Alt+L binding
- where: packages/gestures/src/ui/keyLetter.ts:32 (chordKey)
- scenario: On the German Mac layout, Option+L reports `key: '@'`, `code: 'KeyL'` and `altKey: true`. A binding for `key('Alt+L')` misses because the physical-letter fallback skips printable ASCII punctuation on letter keys. The chord contract says the physical letter is used when a chord types no Latin letter or digit.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyLetter.ts
- size: function
- cause: printable ASCII treated as alphanumeric
- confidence: likely

## A closed native dialog can expose a modal's keyboard events to page shortcuts
- where: packages/gestures/src/ui/modal.ts:66 (isHidden)
- scenario: A host keeps a closed native settings dialog mounted beside an open ARIA dialog. The ARIA dialog marks the page inert in place of setting `aria-modal`. A page dispatcher with no canvas uses `hiddenOutside`, which counts the closed native dialog as a visible sibling and lets a key from the open dialog reach page bindings.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/modal.ts
- size: function
- cause: hidden sibling detection ignores closed native dialogs
- confidence: sure

## A shared aria-hidden ancestor makes a modeless dialog count as modal
- where: packages/gestures/src/ui/modal.ts:44 (hiddenBy)
- scenario: A host sets `aria-hidden` on an editor wrapper for an assistive-technology presentation and keeps both the canvas and a focusable modeless palette inside it. A key from the palette suppresses the canvas bindings because the wrapper's parent contains the dialog. The inference requires a hidden branch beside the dialog's branch, so a shared ancestor should not qualify.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/modal.ts
- size: line
- cause: common ancestry mistaken for a hidden sibling branch
- confidence: sure

## NumberField keeps stepping after its initiating mouse button is released
- where: packages/gestures/src/ui/pointerEnd.ts:23 (onPointerEnd)
- scenario: Hold a NumberField stepper with the primary mouse button, press the secondary button, then release primary while secondary stays down. The mouse reports the chord change as a pointer move with a nonzero buttons mask. The stepper continues repeating until secondary is released because the tracker only tests for a completely empty mask.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/pointerEnd.ts
- size: function
- cause: checks the whole buttons mask instead of the initiating button
- confidence: sure

## Native right-click drops the modifiers declared by ContextMenuSpec
- where: packages/gestures/src/ui/spec.ts:170 (ContextMenuSpec)
- scenario: Register Shift+context-menu and unmodified context-menu actions. Shift-right-click on a surface with no secondary drag binding goes through the native context-menu channel, which omits all modifier flags. Only the unmodified action matches. Adding a secondary drag binding changes the path for the same stationary click, and the synthesized menu carries Shift from the press.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
- size: line
- cause: native event conversion omits modifier flags
- confidence: sure

## An always-matching named phase can change the winning binding
- where: packages/gestures/src/ui/specificity.ts:83 (phaseRank)
- scenario: Register two same-tier Escape bindings with the same target and modifiers. The later one declares `phase: [{ channel: 'pen', phase: '*' }]`. It wins by phase specificity even if the Pen tool is absent. The matcher accepts that atom in every state, so it should tie with the binding that omits phase and follow registration order.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/specificity.ts
- size: function
- cause: atom scoring counts a channel whose engagement is never checked
- confidence: sure

## A semantic kind ending in :selected cannot be selected by name
- where: packages/gestures/src/ui/matchTarget.ts:53 (parseTargetSpec)
- scenario: A custom classifier returns `bodyKind: 'app:selected'` for an app-defined node kind. The typed target `'kind:app:selected'` never matches those nodes and can instead match a selected node of kind `'app'`. App kind names are strings and the selector syntax reserves their final segment without a spelling for the literal name.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/spec.ts, packages/gestures/src/ui/matchTarget.ts
- size: design
- cause: selection suffix collides with an unrestricted kind name
- confidence: sure

## Capturing canvas shortcuts can take arrow navigation from focused tabs
- where: packages/gestures/src/ui/keyOwner.ts:109 (focusedControlOwnsKey)
- scenario: A page uses PageTabs alongside a canvas configured with `keyboard: 'first'` and a live ArrowRight nudge binding. Focus a tab while the canvas can receive shortcuts. The window capture listener can take and prevent ArrowRight before the tab list handles it. The focused-control check reserves Enter and Space for tabs and leaves their navigation keys available to the canvas.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyOwner.ts
- size: function
- cause: tab ownership covers activation only
- confidence: likely

## Slotted items can be found by delegation but omitted from the owned item list
- where: packages/gestures/src/ui/ownElements.ts:22 (ownMatches)
- scenario: A custom element renders an instance root containing a slot inside its shadow root. A light-DOM button assigned to that slot belongs to the instance according to `ownClosest(root, button, selector, boundary)`. The same button is absent from `ownMatches`, so a widget using the list for navigation and the lookup for event delegation can handle a click on an item it cannot navigate to.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/ownElements.ts
- size: function
- cause: DOM queries omit assigned nodes traversed by the ownership check
- confidence: sure

## A second device's press discards a pending native menu from the first device
- where: packages/gestures/src/ui/nativeMenus.ts:57 (nativeMenus)
- scenario: A mouse secondary drag finishes on a platform that posts its native menu after release. Before the menu arrives, a pen barrel press begins on the same surface. That press clears the mouse release record even though the pointers have different IDs. The dispatcher can then open the mouse's menu after a completed drag, despite the native event identifying the mouse pointer.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/nativeMenus.ts
- size: function
- cause: pending secondary releases share one slot across devices
- confidence: likely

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

<!-- done: 10 findings, files read: 18 -->
