## Redrawing a text row with a shorter limit leaves its held value over the limit

- where: packages/menu/src/heldValues.ts:99 (createHeldValues)
- scenario: Open a text row with no initial value and a limit of 20, write "Draft title", then redraw the same row with the same initial value and a limit of 5. The carried value still reads "Draft title". The row should hold "Draft" under its new limit, as it would if the same value were written after the redraw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text truncation only runs on writes
- confidence: sure

## Reusing an entry in two submenus can send an edit to the wrong setter after redraw

- where: packages/menu/src/carryStack.ts:43 (carriedRows)
- scenario: Two submenus reuse a common text entry and one is open with its editor active. Redraw both submenus with distinct replacements for that entry, such as to specialize their setters. The map overwrites the first replacement with the second. A write from the first editor that captured the old entry is forwarded to the second replacement even though the open stack stayed in the first submenu.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts, packages/menu/src/heldValues.ts
- size: design
- cause: entry identity aliases distinct row occurrences
- confidence: sure

## Holding Space during typeahead can activate a row as soon as the next repeat arrives

- where: packages/menu/src/controller.ts:174 (createMenuController.key)
- scenario: With a "Save As" row, type "save", then hold Space. The initial Space finds "save ". The first auto-repeat arriving within 500 ms bypasses the repeat guard. "save  " has no match, so planKey falls through to Space activation and runs Save As. An auto-repeat must never choose the row, even when extending the search fails.
- evidence: read
- severity: medium
- fix: packages/menu/src/keyPlan.ts
- size: function
- cause: repeat guard checks the buffer before the planner can fall back to activation
- confidence: sure

## The increment control can be disabled for a blank row that increment would fill

- where: packages/menu/src/numberValues.ts:26 (menuNumberCanStep)
- scenario: A clearable number row with no lower bound, max 0 and no current value represents an optional nonpositive offset. The helper compares the clamped increment of 0 to the synthetic starting value of 0 and disables increment. The controller's increment on the same row writes 0, which changes the blank value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enablement compares against the synthetic spin origin instead of the held value
- confidence: sure

## A failed typeahead extension prevents starting a new search with the current letter

- where: packages/menu/src/keyPlan.ts:49 (planKey)
- scenario: With "Save" and "Print" and no access letters, type "s" then "p" within 500 ms. "sp" finds nothing, but the fallback retries "sp" and leaves Save highlighted. The November 20 ruling says a failed extension proceeds as with no search, so "p" should start a fresh search and highlight Print.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback typeahead reuses the rejected prefix
- confidence: sure

## A rejected number write can survive a redraw that clamps it

- where: packages/menu/src/heldValues.ts:50 (createHeld.put)
- scenario: A row opened at 10 and holds 20. Its setter for 80 synchronously redraws the row with the same opening value and a new max of 50, then throws. The redraw fits the tentative 80 to 50, and rollback skips it because 50 differs from 80. The controller should still hold 20, which fits the new bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback recognizes tentative writes by pre-redraw value
- confidence: sure

## A successful write can leave a carried value marked as unwritten

- where: packages/menu/src/heldValues.ts:56 (createHeld.put)
- scenario: Hold 80, then redraw the same number row with max 50 and the original opening value. It now holds 50 and owes the host a write. Write 50, and have the setter synchronously redraw again with the same opening value and max. The new row inherits the pending write marker. Writing 50 again invokes the setter again even though the host already received the value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: completion clears the marker on the superseded entry
- confidence: sure

## A left or top placement can shift the menu toward the opposite edge when neither side fits

- where: packages/menu/src/placement.ts:64 (placeMenuUnder)
- scenario: In a viewport 300px wide, anchor a 200px-wide menu to the left of a button spanning x=120 to x=180. Neither side fits. The menu lands at x=100, although sliding the requested left placement just inside the viewport puts it at x=0. The top branch makes the same choice on the vertical axis.
- evidence: read
- severity: low
- fix:
- size: function
- cause: left and top placement fall back to the forward-side shift
- confidence: sure

## Removing the highlighted row leaves its picker rectangle active

- where: packages/menu/src/controller.ts:224 (createMenuController.setEntries)
- scenario: A headless renderer reports a picker beside the highlighted root color row. Redraw the root without the color row. The stack becomes [null], but the level-zero picker rectangle survives because move is told that the first change is at level one. Moving over a surviving row in the triangle toward the former picker still delays its highlight. The controller promises that the child rectangle goes when its row loses highlight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redraw preserves row-child geometry when it only preserves the panel
- confidence: sure

## A captured value entry retains every replacement across redraws

- where: packages/menu/src/heldValues.ts:19 (createHeld)
- scenario: A headless host keeps the original number entry in a long-lived editor callback and redraws the open menu with a fresh entry on each model update. The original entry is still a live WeakMap key, so its successor stays alive, keeping the next successor alive in turn. Every intermediate entry and setter closure stays reachable, and reading or writing through the original entry walks the entire history.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: successor chains retain all intermediate entries behind a live key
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
