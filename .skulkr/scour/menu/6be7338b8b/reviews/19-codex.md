## A pending diagonal hover can act after its submenu closes on redraw
- where: packages/menu/src/controller.ts:193 (setEntries)
- scenario: Hover root submenu A until it opens, then move diagonally across sibling B to defer highlighting B. Redraw with A removed or disabled and B retained. The redraw closes A's child panel, but the old diagonal timer still highlights B and can start opening it. The grace period belongs to the old child panel and should end when that panel closes.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts, packages/menu/src/hover.ts
- size: function
- cause: redraw truncates the open path without cancelling diagonal intent
- confidence: sure

## Enter requests an editor for a read-only color
- where: packages/menu/src/keys.ts:70 (keyStep)
- scenario: A headless host highlights a color swatch with no setter and uses onEdit to open its picker. Enter and Space emit edit for that read-only row, even though isChoosable rejects it and setColor cannot write it.
- evidence: read
- severity: medium
- size: line
- cause: edit routing checks disabled without checking color writability
- confidence: sure

## A redraw that tightens bounds can carry an out-of-range number
- where: packages/menu/src/numberValues.ts:33 (createNumberValues)
- scenario: Open a row with value 5 and max 10, set it to 9, and redraw the same row with value 5 and max 6. numberValue now reports 9 even though setNumber on the new row would constrain that same value to 6. The displayed value stays outside the new range until another write.
- evidence: read
- severity: medium
- size: function
- cause: generic carry copies the held number without applying new bounds
- confidence: sure

## Closing from beforeClose can recurse or choose twice
- where: packages/menu/src/controller.ts:127 (createMenuController)
- scenario: A host flushes a pending text write in beforeClose. The setter synchronously triggers a host callback that dismisses the same controller through key('Tab'). The inner dismissal enters beforeClose again because the outer close has not marked itself in progress. Even if the second field write is a no-op, onClose runs twice. Direct dismissal from beforeClose recurses until stack overflow.
- evidence: read
- severity: medium
- size: function
- cause: close has no reentrancy guard during the pre-close callback
- confidence: sure

## A failed setter can leave its rejected value held after a redraw
- where: packages/menu/src/heldValues.ts:20 (createHeld)
- scenario: A text setter synchronously redraws the menu with a replacement row of the same key and unchanged opening value, then throws. The redraw carries the tentative value to the replacement row. The catch only restores or deletes the old row's map entry, so the live row still reports the rejected write.
- evidence: read
- severity: medium
- size: design
- cause: write rollback uses object identity after a synchronous carry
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

<!-- done: 5 findings, files read: 17 -->
