## A redraw can leave held text longer than the row's new limit
- where: packages/menu/src/heldValues.ts:99 (createHeldValues)
- scenario: Open an empty text row with maxLength 10, write "abcdef", then redraw the same key with the same initial value and maxLength 3. textValue still returns "abcdef". The held value should fit the new row's limit, as setText requires for fresh writes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text carry has no fit function
- confidence: sure

## A reinstated entry can still resolve to its removed replacement
- where: packages/menu/src/heldValues.ts:67 (createHeld.carry)
- scenario: Draw text entry A, redraw its key with disabled entry B, hide that row, then show the original entry A again. A host can reuse A from its normal menu configuration. The reappearance has no old row to pair with A, so the A-to-B forwarding survives. The visible enabled field reads B's value and rejects edits as disabled.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts
- size: function
- cause: forwarding is cleared only for matched rows
- confidence: sure

## A rejected value can survive when its setter redraws with tighter bounds
- where: packages/menu/src/heldValues.ts:50 (createHeld.put)
- scenario: A number row opens at 10 with max 100. Its setter for 80 redraws the row with initial value 10 and max 50, then throws. Carry fits the provisional 80 to 50. The rollback compares 50 with 80, skips the undo, and numberValue returns 50 in place of 10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback identifies its provisional write by the pre-fit value
- confidence: sure

## A setter that redraws can leave a successful write marked as unreported
- where: packages/menu/src/heldValues.ts:56 (createHeld.put)
- scenario: A number row opens at 10, holds 80, and is redrawn with max 50, fitting the held value to 50. The next write of 50 correctly calls the setter. If that setter synchronously redraws the row with the same declared value and bounds, carry copies the unreported flag to the replacement. A subsequent write of 50 invokes the setter again even though it already received 50.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: successful write clears the marker on the previous entry object
- confidence: sure

## A repeated Space can activate an item during a typeahead search
- where: packages/menu/src/keyPlan.ts:30 (planKey)
- scenario: With an item labeled Delete and a second item labeled New Window, type "d" to highlight Delete, then receive a repeated Space within 500 ms. The repeat guard permits Space because a search is active. "d " finds no row, so the planner falls through to activation and runs Delete. The controller promises that a repeated Space can supply search text and cannot choose another row.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts
- size: function
- cause: unsuccessful search extension falls through to activation after the repeat guard
- confidence: sure

## A blank maximum-only number row reports that it cannot step up to zero
- where: packages/menu/src/numberValues.ts:27 (menuNumberCanStep)
- scenario: For a blank row with max 0, no minimum and step 1, menuNumberCanStep returns false for up. The real spin writes 0 and changes the visible value from blank to 0. A renderer using the predicate to enable its up control can hide that available operation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the step predicate compares against the synthetic starting number
- confidence: sure

## A redraw retains diagonal protection from a removed color row
- where: packages/menu/src/controller.ts:224 (createMenuController.setEntries)
- scenario: A highlighted color row has a registered child rectangle and a remembered pointer point. Redraw the root without that row, leaving the root panel open with no highlight. move keeps the root's rowChildren rectangle because the stack length is unchanged and the passed change index is past the root. Until the renderer clears it, a pointer move onto a surviving row inside the old diagonal triangle waits 300 ms for a child that has already lost its owning row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: redraw preserves row child rectangles by depth after a lost highlight
- confidence: sure

## An access letter can lose part of a single declared character during normalization
- where: packages/menu/src/access.ts:7 (accessLetter)
- scenario: A row declares the Hindi letter "क़" (U+0958). NFC expands it to क plus a nukta, and selecting the first code point discards the nukta. accessMatch consequently matches plain "क" and fails to match the actual declared "क़", which foldText retains with its nukta.
- evidence: read
- severity: low
- fix: packages/menu/src/keyPlan.ts
- size: function
- cause: truncation after normalization can cut a canonically decomposed letter
- confidence: sure

## Redrawing one occurrence of a shared row can redirect writes from another submenu
- where: packages/menu/src/carryStack.ts:43 (carriedRows)
- scenario: Two submenus reuse the same text entry object from a common configuration. Redraw the second submenu with a disabled replacement of that entry and keep the original in the first. carriedRows overwrites the first submenu's A-to-A pair with the second's A-to-B pair. Edits on the first submenu's unchanged enabled row are then refused by B.
- evidence: read
- severity: medium
- fix: packages/menu/src/heldValues.ts, packages/menu/src/controller.ts
- size: design
- cause: object identity alone cannot distinguish occurrences in different submenu paths
- confidence: sure

## A captured row keeps every intermediate redraw alive
- where: packages/menu/src/heldValues.ts:69 (createHeld.carry)
- scenario: Keep a captured number entry in a field callback while a live menu redraws that row with a fresh object on each update. The original entry keeps its replacement alive through the WeakMap value, and that replacement keeps the next alive, all the way to the current entry. Each redraw extends the retained chain and every read through the capture walks it, even when the intermediate entries have no other users.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: forwarding uses a chain of strong values behind reachable weak keys
- confidence: sure

## Files read

packages/menu/src/access.ts
packages/menu/src/carryStack.ts
packages/menu/src/controller.ts
packages/menu/src/dismiss.ts
packages/menu/src/entries.ts
packages/menu/src/heldValues.ts
packages/menu/src/hover.ts
packages/menu/src/index.ts
packages/menu/src/keyPlan.ts
packages/menu/src/keys.ts
packages/menu/src/links.ts
packages/menu/src/numberText.ts
packages/menu/src/numberValues.ts
packages/menu/src/pbt.fixture.ts
packages/menu/src/placement.ts
packages/menu/src/triangle.ts
packages/menu/src/typeahead.ts

<!-- done: 10 findings, files read: 17 -->
