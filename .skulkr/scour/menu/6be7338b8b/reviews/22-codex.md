## Removing the highlighted root row leaves its old picker hit area active
- where: packages/menu/src/controller.ts:224 (setEntries)
- scenario: Highlight a color row, register its floating picker with setRowChild, then redraw without that row. The stack becomes [null], but move receives changed = 1 and retains the old level-0 picker rectangle. The highlight disappearing should drop its child geometry immediately.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts
- size: function
- cause: redraw preserves child geometry at a level whose highlight was lost
- confidence: sure

## Redrawing a text row with a shorter limit leaves an overlong held value
- where: packages/menu/src/heldValues.ts:99 (createHeldValues)
- scenario: Set a text row to "long", then redraw its key with the same initial value and maxLength reduced to 2. textValue still returns "long", while the same row's setText clips it to "lo". The held value should respect the new limit as held numbers respect updated bounds.
- evidence: read
- severity: medium
- fix: packages/menu/src/heldValues.ts
- size: function
- cause: text truncation runs only on writes
- confidence: sure

## A setter that synchronously redraws its row leaves an acknowledged value marked unwritten
- where: packages/menu/src/heldValues.ts:56 (createHeld)
- scenario: Write a number, redraw with the same initial value and a tighter maximum, then commit the clipped value. If that setter synchronously redraws using a fresh entry with the same bounds and initial value, carry moves the untold marker to the replacement. put clears the old entry's marker, so submitting the same value again calls its setter again.
- evidence: read
- severity: low
- fix: packages/menu/src/heldValues.ts
- size: function
- cause: write acknowledgement uses the pre-callback entry identity
- confidence: sure

## A repeated Space can activate a row when it fails to extend typeahead
- where: packages/menu/src/controller.ts:174 (createMenuController.key)
- scenario: With an enabled "Save" command and no other matching rows, type "s" and send a repeated Space within 500 ms. The repeat guard lets it through because the search is live, then planKey falls through to activation because "s " matches nothing. A repeated Space should be consumed without activation when it cannot act as search text.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts, packages/menu/src/keyPlan.ts
- size: function
- cause: repeat is checked before deciding whether Space is text or activation
- confidence: sure

## A left or top button menu shifts as if it preferred the opposite side
- where: packages/menu/src/placement.ts:64 (placeMenuUnder)
- scenario: In a 300 px wide viewport, a button spans x = 130–170 and a 200 px menu requests the left side. Neither side fits. The left request uses the right-first fallback and starts at x = 100, while shifting the preferred left placement into bounds gives x = 0. The same reversal affects a top request that fits on neither vertical side.
- evidence: read
- severity: low
- fix: packages/menu/src/placement.ts
- size: function
- cause: both physical sides share the forward fallback
- confidence: sure

## A parent padding hover cancels an unrelated pending submenu open
- where: packages/menu/src/hover.ts:84 (createHover)
- scenario: A root submenu is open. Hover a submenu row in its child panel, then send hover(0, null) while crossing the root panel padding or leaving it. The parent hover is supposed to leave the open child panel in place and otherwise be ignored, but hoverNow first cancels the child panel's pending open. The child row stays highlighted and its submenu never opens without another pointer event.
- evidence: read
- severity: low
- fix: packages/menu/src/hover.ts
- size: function
- cause: parent no-op hover clears shared pending work before deciding to do nothing
- confidence: likely

## A throwing setter can leave its failed write held after a redraw clamps it
- where: packages/menu/src/heldValues.ts:50 (createHeld)
- scenario: A number row holds 2 and its setter for 8 synchronously redraws the same key with the same initial value and max 5, then throws. carry stores 5 on the replacement. Rollback compares that to the attempted 8 and leaves 5 held even though the write failed. The previous 2 still fits and should be restored.
- evidence: read
- severity: medium
- fix: packages/menu/src/heldValues.ts
- size: function
- cause: rollback identifies a write by its value before redraw fitting
- confidence: sure

## Keeping a captured value row alive retains every replacement across redraws
- where: packages/menu/src/heldValues.ts:69 (createHeld)
- scenario: A host keeps the entry captured by an open field and redraws the menu using freshly allocated entries with the same key on every update. The captured entry keeps its first replacement alive as a WeakMap value, which keeps the next alive in turn. Intermediate entries and the closures they capture accumulate for as long as the field holds the original. The captured entry should still resolve to the current row while intermediate versions can be collected.
- evidence: read
- severity: medium
- fix: packages/menu/src/heldValues.ts
- size: design
- cause: forwarding chains retain each intermediate entry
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
