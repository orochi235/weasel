## A removed color row leaves its picker in the hover geometry
- where: packages/menu/src/controller.ts:224 (setEntries)
- scenario: Open a picker on the highlighted color row, redraw the menu without that root row, and move across another row toward the old picker rectangle before the host reports new geometry. The highlight is null, but its old picker still delays the new hover. Removing the row should immediately remove its picker from the diagonal allowance.
- evidence: read
- severity: low
- size: function
- cause: redraw preserves row-child rectangles by level even when the highlighted row was lost
- confidence: sure

## A redraw can leave held text longer than its new limit
- where: packages/menu/src/heldValues.ts:99 (createHeldValues)
- scenario: Set a row's text to `hello`, then redraw with the same key and original value but change maxLength from 10 to 3. The controller still returns `hello` for the new row, even though writing it to that row would give `hel`.
- evidence: read
- severity: medium
- size: function
- cause: text truncation is only applied on writes
- confidence: sure

## A held Space can activate a row during typeahead
- where: packages/menu/src/controller.ts:174 (key)
- scenario: With an item labeled `Save As`, type `save` and hold Space. The first Space extends the search to `save `. The first repeat attempts `save  `, finds no match, falls through to activation and runs the item. A repeated Space should only be search text or be swallowed.
- evidence: read
- severity: medium
- fix: packages/menu/src/keyPlan.ts
- size: function
- cause: repeat handling checks for a live search but allows a failed extension to fall through to activation
- confidence: sure

## The first downward step on an empty endless row writes negative infinity
- where: packages/menu/src/numberValues.ts:20 (stepFrom)
- scenario: For an unset number with min 0, max 10, step 1 and endless `min`, press minus. The synthetic starting value -1 is already the endless stop, so the downward step writes negative infinity. The ruled first step in either direction should land on 0.
- evidence: read
- severity: medium
- size: function
- cause: the empty-row starting value coincides with the endless stop
- confidence: sure

## A setter that redraws after a successful write leaves the new row marked unwritten
- where: packages/menu/src/heldValues.ts:56 (createHeld)
- scenario: Set a number to 8, then redraw with the original opening value and tighten max to 5. Write the displayed 5, with its setter synchronously redrawing the same row again to refresh labels while leaving the opening value and max unchanged. A subsequent write of the same 5 calls the setter again even though the host already received 5.
- evidence: read
- severity: low
- size: function
- cause: the successful write clears the marker on the pre-redraw object only
- confidence: sure

## A rejected write survives when its setter redraws with tighter bounds
- where: packages/menu/src/heldValues.ts:50 (createHeld)
- scenario: A number opened at 2. Writing 8 calls a setter that redraws the row with the same opening value and max 5, then throws. The redraw clamps the tentative 8 to 5, and rollback keeps 5 because it differs from 8. The row should still show 2 and a retry should reach the setter.
- evidence: read
- severity: medium
- size: function
- cause: rollback identifies the in-flight write by the value it had before fitting
- confidence: sure

## An old row reference keeps writing through a removed replacement
- where: packages/menu/src/heldValues.ts:21 (createHeld)
- scenario: Capture a number row A, redraw it as B with a newer setter, and then remove B in another redraw. A write through A still invokes B's setter even though its row is gone. The documented fallback for a captured entry whose row is gone is that entry's own setter.
- evidence: read
- severity: medium
- size: function
- cause: forwarding links still resolve to the last replacement after it leaves the menu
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

<!-- done: 7 findings, files read: 17 -->
