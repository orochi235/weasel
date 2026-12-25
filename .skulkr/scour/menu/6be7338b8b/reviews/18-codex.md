## A close callback can close the same menu again
- where: packages/menu/src/controller.ts:127 (finish)
- scenario: A host commits its field in beforeClose using setText. A subscriber reacts synchronously by sending Escape to close the menu. The nested Escape still sees an open controller and reenters beforeClose. If it writes another changed value on each pass, this repeats until the stack overflows. The close should run once while the field commit can still write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: close transition has no reentrancy guard
- confidence: sure

## A delayed field commit can write through a disabled or removed row
- where: packages/menu/src/heldValues.ts:12 (write)
- scenario: A host keeps the text field's blur callback across a redraw that disables or removes its row. Calling the captured setText with the old enabled entry invokes the old setter and stores a value against an entry that is no longer shown. A disabled or removed row should no longer accept edits.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts
- size: design
- cause: write eligibility comes from the captured entry instead of the active menu
- confidence: sure

## A number held across a redraw can stay beyond the new bounds
- where: packages/menu/src/numberValues.ts:32 (createNumberValues)
- scenario: A zoom row opens at 8 with max 20 and the user sets 15. The host redraws it with the same key and opening value but max 10. numberValue still returns 15 even though writing 15 through that row now yields 10. Carried numeric edits should honor the redrawn row's bounds.
- evidence: read
- severity: medium
- fix: packages/menu/src/heldValues.ts
- size: function
- cause: generic carry preserves the numeric value without checking new bounds
- confidence: sure

## A blank number can step straight to negative infinity
- where: packages/menu/src/numberValues.ts:18 (stepFrom)
- scenario: Open a number row with value undefined, min 0, step 1 and endless 'min'. Press minus. The synthetic starting value is -1 and spinKey returns negative infinity. The documented first step for a blank bounded row should land on the minimum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the synthetic blank starting point coincides with the endless stop
- confidence: sure

## Enter asks the host to edit a read-only color
- where: packages/menu/src/keys.ts:70 (keyStep)
- scenario: Highlight an enabled color swatch with no setter and press Enter or Space. The controller calls onEdit even though isChoosable rejects that row. A host that opens an editor in response gets an edit request for a row it cannot write.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard edit checks disabled but omits the color setter check
- confidence: sure

## An RTL menu slides toward the wrong edge when neither side fits
- where: packages/menu/src/placement.ts:21 (flipOrShiftBack)
- scenario: In a 300px viewport, open a 200px context menu at x=150. LTR places it at x=100. Reflecting the same input for RTL should place it at x=0, but RTL also returns x=100. The same fallback affects RTL submenus and horizontal alignment below buttons.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mirrored helper reuses the forward fallback
- confidence: sure

## Redrawing during a hover notification can lose the pending submenu open
- where: packages/menu/src/hover.ts:79 (hoverNow)
- scenario: Hover a submenu at index 0. A synchronous subscriber inserts an item before it using setEntries, which correctly moves the highlight to index 1. When the hover resumes it tests index 0, now an item, and never schedules the submenu to open while the pointer rests. It should follow the carried highlight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hover reads its old index after notifying subscribers
- confidence: sure

## Redrawing can carry the highlight while dropping the same row from onCarry
- where: packages/menu/src/carryStack.ts:42 (carriedRows)
- scenario: A host redraws a highlighted item as a submenu with the same key when more choices become available. The controller preserves the highlight on it by key, but onCarry reports the old row as gone. A host tracking the anchor by that callback loses the row that the controller still treats as the same anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: highlight and redraw callback pair rows by different identity rules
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

<!-- done: 8 findings, files read: 17 -->
