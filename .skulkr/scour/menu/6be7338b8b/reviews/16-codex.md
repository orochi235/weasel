## Enter and Space request editing a read-only color row
- where: packages/menu/src/keys.ts:70 (keyStep)
- scenario: Highlight an enabled color swatch declared without a setter and press Enter or Space. The controller calls the host's onEdit even though isChoosable rejects the row and setColor cannot write it.
- evidence: read
- severity: medium
- size: line
- cause: missing setter check
- confidence: sure

## A before-close hook can recursively close the menu
- where: packages/menu/src/controller.ts:127 (finish)
- scenario: A host commits a field in beforeClose via setText. A subscriber responding to that write forwards Tab to the controller to dismiss the menu. The controller still accepts close requests during beforeClose and calls the hook again. Even if the subscriber forwards Tab only once, onClose runs twice instead of once.
- evidence: read
- severity: medium
- size: function
- cause: no closing guard during callbacks
- confidence: sure

## A redraw can carry an edited number beyond the new bounds
- where: packages/menu/src/controller.ts:188 (setEntries)
- scenario: A row opens at 10 with maximum 100, is edited to 80, then is redrawn with the same key and initial value but maximum 50 after another option changes. numberValue still returns 80, even though a fresh setNumber call on that row clamps the same value to 50.
- evidence: read
- severity: medium
- fix: packages/menu/src/numberValues.ts, packages/menu/src/heldValues.ts
- size: function
- cause: carry ignores changed bounds
- confidence: sure

## Replacing the highlighted root row leaves its typeahead query active
- where: packages/menu/src/controller.ts:193 (setEntries)
- scenario: Type “s” to highlight Save, then have a live redraw replace the root rows with Open and Settings and remove Save. The highlight clears to null, but typing “o” within the reset window searches for “so” and fails to highlight Open. Losing the highlighted row should discard the query that selected it.
- evidence: read
- severity: medium
- size: function
- cause: redraw always reports the surviving stack as unchanged
- confidence: sure

## Diagonal grace can still act after a redraw closes its submenu
- where: packages/menu/src/hover.ts:109 (createHover.carry)
- scenario: Move from an open submenu's root row diagonally across another root row so the second hover is deferred. A redraw disables the submenu's root row, closing its panel, but keeps the second row. The old grace callback can still move the highlight or queue opening another submenu after the panel it was protecting has disappeared.
- evidence: read
- severity: low
- fix: packages/menu/src/controller.ts
- size: function
- cause: deferred hover tracked without validating the protected panel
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
