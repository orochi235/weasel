## Repeated Space can activate a row during typeahead
- where: packages/menu/src/controller.ts:174 (createMenuController.key)
- scenario: With a single item named Open File, type Open and hold Space. The initial Space extends the matching search to "Open ". Its repeat passes the repeat guard, the search for "Open  " misses, and the key plan chooses Open File. A repeated Space should only contribute search text or be consumed without activation.
- evidence: read
- severity: medium
- fix: packages/menu/src/keyPlan.ts
- size: function
- cause: the repeat guard checks whether a search is active without checking whether it consumes Space
- confidence: sure

## A redraw keeps picker geometry after removing its highlighted row
- where: packages/menu/src/controller.ts:224 (createMenuController.setEntries)
- scenario: Register a picker rectangle for a highlighted root color row, then redraw with that color row gone. The stack becomes [null] but retains the picker rectangle. A subsequent hover on another row heading through the old triangle can be deferred for 300 ms despite the picker having lost its anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: redraw treats every surviving level as an unchanged highlight
- confidence: sure

## Tightening a text row's length leaves its held value over the new limit
- where: packages/menu/src/heldValues.ts:100 (createHeldValues)
- scenario: Open a text row whose initial value is empty and maxLength is 12, write "abcdef", then redraw that key with the same initial value and maxLength 3. textValue still returns "abcdef", although the row now takes at most three UTF-16 units and new writes are cut to that limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text carry omits the length fitting applied on writes
- confidence: sure

## Replacing a color row with its picker drops the held color
- where: packages/menu/src/carryStack.ts:43 (carriedRows)
- scenario: Open Fill with an initial color of #000000 and set it to #ff0000. Redraw Fill as a same-key submenu whose edits row still declares #000000. Reading the picker color returns #000000 and writes through the captured old Fill still use its old setter. The color and its live setter should carry to the edits row, as they do for the reverse transition.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts, packages/menu/src/heldValues.ts
- size: design
- cause: one map key is used for both the rendered row and its backing color
- confidence: sure

## A rejected number write survives when its setter redraws with tighter bounds
- where: packages/menu/src/heldValues.ts:50 (createHeld.put)
- scenario: A number row opens at 10 with max 100. Its setter for 80 synchronously redraws the same row at initial value 10 and max 50, then throws. The attempted 80 carries as 50 and escapes rollback because 50 differs from 80. The row should still hold 10 after the rejected write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback identifies a pending write by its pre-fit value
- confidence: sure

## A successful write can leave the replacement row marked as unwritten
- where: packages/menu/src/heldValues.ts:56 (createHeld.put)
- scenario: A redraw clamps held zoom from 80 to 50, so 50 is marked for delivery on its next write. Writing 50 calls the setter, which redraws the row with the same declared value and bounds. The replacement inherits the undelivered flag and the next identical write calls the setter again, even though 50 was already delivered.
- evidence: read
- severity: low
- fix:
- size: function
- cause: successful write clears delivery state only for the pre-redraw object
- confidence: sure

## Retaining a captured value row retains every intermediate redraw
- where: packages/menu/src/heldValues.ts:69 (createHeld.carry)
- scenario: Cache a captured slider row as the controller API supports, then repeatedly redraw the open menu with freshly constructed rows while editing. The retained first row keeps the chain of every subsequent row and its setter alive, and reads through that first entry traverse the entire chain on every call. Only the current replacement needs to remain reachable through the captured row.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: forwarding values strongly reference each successive weak key
- confidence: sure

## A reinserted value row can write through the setter of a removed row
- where: packages/menu/src/heldValues.ts:67 (createHeld.carry)
- scenario: Save a reusable number entry A, redraw its key as B, temporarily remove the row, then show the original A again. A write using the displayed entry A follows the surviving A-to-B link and invokes B's setter. Reinsertion should use A's value, bounds, and setter.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts
- size: function
- cause: forwarding is cleared for carried destinations only
- confidence: sure

## A highlight subscriber can close a keep-open menu before its action still runs
- where: packages/menu/src/controller.ts:154 (createMenuController.choose)
- scenario: Subscribe a headless host that disposes the menu when the highlight leaves its permitted rows, then press a previously unhighlighted keepOpen item. Publishing the highlight calls that subscriber synchronously and disposes the menu. choose then invokes the captured action on the disposed menu. It should finish the selection before publishing the highlight, or recheck that the menu and row still take the action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection crosses a synchronous subscriber callback without revalidating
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

<!-- done: 9 findings, files read: 17 -->
