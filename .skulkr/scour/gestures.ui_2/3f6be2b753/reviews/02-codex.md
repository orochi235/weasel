## A target predicate method loses its receiver during matching
- where: packages/gestures/src/ui/matchTarget.ts:102 (matchTarget)
- scenario: A caller builds a drag target with a method that reads its own configuration, for example `{ accepted: 'handle:nw', kindOf: Object.assign(function (this: { accepted: string }, hit: unknown) { return hit === this.accepted }, { readsAffordance: true }) }`. The object satisfies the predicate target type, and calling its method directly uses its configuration. Matching calls the function on the parsed form, so it reads an undefined `accepted` and rejects the configured hit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: predicate extracted from its receiver
- confidence: sure

## Capitalized input types lose activation ownership in XHTML
- where: packages/gestures/src/ui/keyOwner.ts:64 (activatesFocusedControl)
- scenario: In an XHTML document a focused `<input type="CHECKBOX"/>` is a checkbox and its reflected `type` is `checkbox`. Space should toggle it. The XML attribute selector for lowercase `checkbox` misses the uppercase markup, so a page-level Space binding can prevent the toggle. Arrow ownership already uses the normalized property for radio inputs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw CSS attribute comparison for native input types
- confidence: sure

## Greek final sigma and capital sigma fail a case-insensitive binding match
- where: packages/gestures/src/ui/match.ts:73 (matchKey)
- scenario: Bind an unmodified key to capital sigma `Σ` and press the Greek final-sigma key `ς`. Both have the same uppercase form, but the matcher lowers them to `σ` and `ς` and refuses the binding. The same mismatch occurs between a binding captured as `ς` and its shifted form `Σ` when Shift is optional.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lowercasing in place of case folding
- confidence: sure

## AltGr type-ahead on a native select can trigger a canvas binding
- where: packages/gestures/src/ui/keyOwner.ts:91 (selectOwnsKey)
- scenario: Focus a native select containing an option beginning with Polish `ł` and type AltGr+L on Windows. The event carries Ctrl and Alt, so the select declines it before checking whether it is a printable character. The routing keyboard channel already recognizes this keystroke as AltGr text and retries it without Ctrl and Alt, where a page binding for `ł` can prevent the select's type-ahead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw command flags checked before AltGr typing
- confidence: sure

## A closed shadow root hides the modal ancestry of slotted controls
- where: packages/gestures/src/ui/modal.ts:91 (inModalOver)
- scenario: A web component puts an ARIA modal with `aria-modal="true"` and a slot inside its closed shadow root. A light-DOM button assigned to that slot has focus while a canvas outside the component holds the keys. The event names the slotted button, but its public `assignedSlot` is null. The walk jumps to the host, never checks the modal, and allows the outside canvas to take a key such as Delete.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: design
- cause: modal ownership inferred solely from externally visible ancestry
- confidence: sure

## Hidden siblings defeat modal detection for page-level listeners
- where: packages/gestures/src/ui/modal.ts:66 (isHidden)
- scenario: A modal library opens an ARIA dialog and marks the app root inert. A persistent sibling such as `<div id="legacy-panel" hidden>` sits beside both. The no-canvas dispatcher calls `hiddenOutside`, which counts that sibling as visible and keeps offering page-level bindings to a focused button inside the modal. The hidden sibling cannot receive interaction and should not invalidate the inert-background evidence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hidden siblings are counted as interactive
- confidence: sure

## Starting a second secondary press discards the first pointer's pending menu
- where: packages/gestures/src/ui/nativeMenus.ts:57 (nativeMenus)
- scenario: A pen barrel press releases and is remembered for its delayed native menu. A mouse secondary press starts before that menu is delivered. The mouse press clears the single released record, so even a later contextmenu explicitly naming the pen falls through to fresh dispatch and can reopen a menu or open one after the pen drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared release record cleared by a different pointer
- confidence: sure

## A recovered release is recorded as a real menu-producing release
- where: packages/gestures/src/ui/nativeMenus.ts:62 (nativeMenus)
- scenario: A secondary button comes up outside the document during a drag. Its next buttonless pointermove ends the session through the routing pointer channel's missed-release path, which calls `ended` with that move. The tracker saves it as a new pending native menu at the move's point and time. An unnamed menu near that point can then be swallowed even though the reported move was never a menu-producing release.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: line
- cause: a recovery sample is treated as a pointerup
- confidence: sure

## Paste specs accept required modifiers the paste channel cannot supply
- where: packages/gestures/src/ui/spec.ts:304 (PasteSpec)
- scenario: A caller declares a plain-text paste binding with `mods: { shift: true }` for Shift+Ctrl+V. If the browser delivers a paste event, the clipboard channel always fills in false for Shift and every other modifier. The binding can never run on a system paste, even though both the public spec and the route grammar accept the qualifier.
- evidence: read
- severity: medium
- fix: packages/gestures/src/grammar/routeToSpec.ts, packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: design
- cause: paste exposes modifier requirements without a modifier source
- confidence: sure

## Slotted items can be found by target but omitted from instance enumeration
- where: packages/gestures/src/ui/ownElements.ts:21 (ownMatches)
- scenario: A component renders an instance root inside its open shadow root, with an item slot inside the instance. A matching item supplied as a light-DOM child of the host is assigned to that slot. `ownClosest` finds the item and `instanceRootOf` returns the instance root by following the slot. `ownMatches` starts with a DOM descendant query on the instance, so the same item is absent from enumeration used for keyboard traversal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM query and ownership lookup follow different trees
- confidence: sure

## A pointer press dispatched on a foreign document listens on the wrong document
- where: packages/gestures/src/ui/pointerEnd.ts:13 (onPointerEnd)
- scenario: A popout or iframe integration dispatches a synthetic pointerdown directly on that document and uses `onPointerEnd` to track the press. The Document target is a Node with a null `ownerDocument`, so the helper registers on the calling realm's global document. The release in the iframe never ends the press, and listeners stay installed until explicitly stopped or a matching event reaches the wrong document.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Document targets have no ownerDocument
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

<!-- done: 11 findings, files read: 18 -->
