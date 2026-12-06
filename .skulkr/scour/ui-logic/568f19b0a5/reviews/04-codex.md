## A zero-valued icon disappears from either side of a button
- where: packages/ui-logic/src/button.ts:39 (buttonParts)
- scenario: Render a DOM Button with leadingIcon={0} or trailingIcon={0}. React can render the numeric node as 0, and the icon-only path passes that same node through, but the truthiness checks drop the side slot from both drawing and measurement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness used for icon presence
- confidence: sure

## An icon-only button loses its square shape when only height is constrained
- where: packages/ui-logic/src/button.ts:109 (measureButton)
- scenario: Measure an icon-only button whose theme height is 28px with maxHeight 20 and unbounded width. It reports 28×20 even though 20×20 satisfies both axes and the icon-only sizing contract calls for a square.
- evidence: read
- severity: low
- fix:
- size: function
- cause: square width is derived before height is constrained
- confidence: sure

## Menu shortcut columns are measured in the wrong font
- where: packages/ui-logic/src/menuPanel.ts:113 (measureMenuPanel)
- scenario: Measure a menu whose widest row has a shortcut such as Ctrl+Shift+1 under a theme with distinct UI and numeric faces. The DOM shortcut uses the numeric face and tabular digits, and also inherits bold weight on a current row. The measurement uses regular UI text for every shortcut, giving the wrong column and potentially the wrong panel width.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/measure.ts, packages/ui/src/createDomMeasureEnv.ts, packages/hud/src/menu/panelCommands.ts
- size: design
- cause: shortcut typography omitted from the shared font metrics
- confidence: sure

## Fractional separator spacing shifts the measured rule away from the center
- where: packages/ui-logic/src/menuPanel.ts:126 (measureMenuPanel)
- scenario: Set --wzl-space-1 to 2.5px. The separator span is 6px tall, but the rule starts 3px below its top, leaving 3px above and 2px below. The DOM uses 2.5px on both sides.
- evidence: read
- severity: low
- fix:
- size: line
- cause: floored half-height used instead of half the space around the rule
- confidence: sure

## A wrapped empty-state message is measured as a single line
- where: packages/ui-logic/src/rowList.ts:109 (measureRowList)
- scenario: Measure a DOM item list with no rows, a 120px fixed width, and empty text such as "No layers match your current search". The DOM empty-state box wraps at spaces and grows with the line count. The shared measure reserves one line plus padding, so a host laying out the next control from the result gets too little height.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/measure.ts, packages/ui/src/createDomMeasureEnv.ts, packages/hud/src/widgets/list/drawList.ts
- size: design
- cause: empty-state layout has no wrapping step
- confidence: sure

## Collapsible whitespace inflates the measured width of DOM labels
- where: packages/ui-logic/src/button.ts:104 (measureButton)
- scenario: Measure a DOM button with the string label "Save    as" and unbounded constraints. The canvas text callback counts four space advances while the DOM label's nowrap rule collapses the run to one space. The returned width is too large. The same measurement path affects nowrap labels in row lists and menu panels.
- evidence: read
- severity: low
- fix: packages/ui/src/createDomMeasureEnv.ts, packages/ui-logic/src/rowList.ts, packages/ui-logic/src/menuPanel.ts
- size: function
- cause: raw text advances used for whitespace-collapsing CSS labels
- confidence: sure

## Files read

packages/ui-logic/src/button.ts
packages/ui-logic/src/controlSize.ts
packages/ui-logic/src/focus.ts
packages/ui-logic/src/hold.ts
packages/ui-logic/src/index.ts
packages/ui-logic/src/measure.ts
packages/ui-logic/src/menuPanel.ts
packages/ui-logic/src/pbt.fixture.ts
packages/ui-logic/src/rowList.ts

<!-- done: 6 findings, files read: 9 -->
