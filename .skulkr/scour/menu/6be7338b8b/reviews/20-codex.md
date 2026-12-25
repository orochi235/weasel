## A pending hover can open a replacement after the original submenu was removed
- where: packages/menu/src/hover.ts:66 (openHovered)
- scenario: Hover submenu A, redraw the same key as a normal item, then redraw that item as submenu B before the original 200 ms expires. The timer opens B without a fresh hover or a full dwell on B.
- evidence: read
- severity: low
- fix: packages/menu/src/controller.ts
- size: line
- cause: delayed open checks depth but misses row eligibility
- confidence: sure

## Enter dispatches an edit for a read-only color row
- where: packages/menu/src/keys.ts:70 (keyStep)
- scenario: Highlight a color swatch without a setter and press Enter or Space. The controller calls onEdit with the swatch, even though it is read-only and isChoosable rejects it.
- evidence: read
- severity: medium
- size: line
- cause: keyboard edit checks disabled but misses setter presence
- confidence: sure

## A live number edit survives a redraw outside the new bounds
- where: packages/menu/src/numberValues.ts:31 (createNumberValues)
- scenario: Start with value 5 and max 100, write 80, then redraw the same key with value 5 and max 10. numberValue still returns 80, while a fresh setNumber of 80 on that row would hold 10.
- evidence: read
- severity: medium
- size: function
- cause: carrying held values skips numeric bounds
- confidence: sure

## A setter that redraws and throws leaves its failed edit held on the new row
- where: packages/menu/src/heldValues.ts:20 (createHeld)
- scenario: A text setter redraws the menu with the same key and opening value, then throws while saving. carry copies the optimistic edit to the replacement row. The catch restores or deletes only the old object key, so textValue on the replacement still returns the failed edit.
- evidence: read
- severity: medium
- size: design
- cause: rollback targets original identity after a synchronous carry
- confidence: sure

## A close hook can recursively close the same menu
- where: packages/menu/src/controller.ts:127 (finish)
- scenario: A host commits its draft in beforeClose and that commit synchronously routes Escape back to the controller. The second Escape reenters beforeClose because closed is set only after the hook returns. A hook that repeats that dispatch overflows the stack. Close should run once while draft writes remain possible.
- evidence: read
- severity: medium
- size: function
- cause: no guard against reentrant close during draft commit
- confidence: sure

## A pending submenu timer can open the wrong row after a synchronous redraw
- where: packages/menu/src/hover.ts:78 (hoverNow)
- scenario: Hover submenu A at index 0. A stack subscriber redraws and swaps A with submenu B at index 1. The stack carries A to index 1, but hoverNow still checks index 0, now B. If B is disabled or replaced with a normal item, A never opens even though the pointer hover was carried to A.
- evidence: read
- severity: medium
- size: function
- cause: hover eligibility reads an index from before subscriber notification
- confidence: sure

## Right-to-left placement shifts to the opposite viewport edge when neither side fits
- where: packages/menu/src/placement.ts:21 (flipOrShiftBack)
- scenario: In a 300px-wide viewport, open a 200px-wide context menu at x=150. LTR shifts the menu to x=100. With the same centered anchor RTL also chooses x=100, leaving the menu mostly to the right of the anchor. The mirrored result is x=0, preserving the preferred leftward direction as far as the viewport allows.
- evidence: read
- severity: low
- size: line
- cause: mirrored placement reuses the forward fallback edge
- confidence: sure

## A disabled number row reports that its step control can move it
- where: packages/menu/src/numberValues.ts:23 (menuNumberCanStep)
- scenario: Ask whether a disabled number row holding 5 with bounds 0 and 10 can step up. The helper returns true, while spin on the same row returns false and leaves it at 5. A renderer consulting the helper can offer a step the controller rejects.
- evidence: read
- severity: low
- size: line
- cause: step availability ignores disabled state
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
