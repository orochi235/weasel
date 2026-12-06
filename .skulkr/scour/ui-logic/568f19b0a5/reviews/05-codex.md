## Button drops zero-valued leading and trailing icons
- where: packages/ui-logic/src/button.ts:39 (buttonParts)
- scenario: A DOM button with leadingIcon={0} passes a valid visible React node to buttonParts. The truthiness check omits the slot and its width, so zero disappears. The trailing slot behaves the same way.
- evidence: read
- severity: low
- size: line
- cause: truthiness used to detect icon presence
- confidence: sure

## Menu shortcuts are measured in the label font
- where: packages/ui-logic/src/menuPanel.ts:113 (measureMenuPanel)
- scenario: A DOM menu whose widest row has a long shortcut measures that shortcut in the UI face, while Menu.module.css renders it in the numeric face with tabular digits. The calculated intrinsic panel width and trailing column width differ from the rendered ones whenever those font advances differ.
- evidence: read
- severity: medium
- size: function
- cause: shortcut measurement reuses the label font
- confidence: sure

## Menu separator lines shift under fractional spacing
- where: packages/ui-logic/src/menuPanel.ts:126 (measureMenuPanel)
- scenario: With --wzl-space-1 set to 1.5px, the separator span is 4px tall and CSS places its 1px rule 1.5px below the span top. The measured rule starts 2px below the top instead, and the HUD draws the rule at that offset.
- evidence: read
- severity: low
- size: line
- cause: rounding the span midpoint instead of accounting for the rule's height
- confidence: sure

## Measuring an empty item list drops wrapped lines
- where: packages/ui-logic/src/rowList.ts:109 (measureRowList)
- scenario: An empty ItemList with an ordinary multiword message in a narrow fixed-width sidebar wraps in the DOM. Measurement still reserves one line plus padding, so a host using the reported height underallocates space for the empty message.
- evidence: read
- severity: medium
- size: design
- cause: empty state always measured as one line
- confidence: sure

## Menu and list labels are measured at a different weight from the themed DOM
- where: packages/ui-logic/src/rowList.ts:71 (rowListMetrics), packages/ui-logic/src/menuPanel.ts:45 (menuPanelMetrics)
- scenario: An app using the kit's fonts stylesheet inherits its default weight of 300 for ItemList labels, empty messages, and ordinary menu rows. The shared metrics request weight 400, which gives different advances for faces whose glyph widths vary with weight. Intrinsic widths and part boxes can therefore disagree with the DOM even in the stock theme.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/measure.ts, packages/ui/src/createDomMeasureEnv.ts
- size: design
- cause: hardcoded font weight ignores inherited typography
- confidence: sure

## Button measurement assigns token dimensions to arbitrary icon nodes
- where: packages/ui-logic/src/button.ts:103 (measureButton)
- scenario: A DOM button with a 24px image as its leadingIcon renders the image at 24px in a nonshrinking slot, but the default medium button measurement reserves only 14px. Width calculated for the button is 10px short, so placing it at that width can squeeze the label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.tsx, packages/ui/src/components/Button/Button.module.css
- size: function
- cause: measurement assumes every icon slot is token-sized while CSS sizes only direct SVGs
- confidence: sure

## Button measurement counts spaces that the DOM label collapses
- where: packages/ui-logic/src/button.ts:104 (measureButton)
- scenario: A DOM button labeled "Save  as" measures both internal spaces through the canvas, while its nowrap label collapses the run to one. The reported intrinsic width and adjacent part positions differ from the rendered button.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: line
- cause: raw text is measured before DOM whitespace collapsing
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

<!-- done: 7 findings, files read: 9 -->
