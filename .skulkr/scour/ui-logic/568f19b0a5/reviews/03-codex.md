## A numeric zero icon disappears and a boolean true creates an empty icon slot
- where: packages/ui-logic/src/button.ts:39 (buttonParts), packages/ui-logic/src/button.ts:41 (buttonParts)
- scenario: Pass a React node of 0 as a leading or trailing icon, or pass true as the result of a conditional. The visible zero is dropped from both measure and draw, while the invisible boolean adds an icon-width slot and gap. Slot presence should follow whether the node renders.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Button/Button.tsx
- size: function
- cause: truthiness stands in for icon presence
- confidence: sure

## Menu shortcut widths use the label font instead of the shortcut font
- where: packages/ui-logic/src/menuPanel.ts:113 (measureMenuPanel)
- scenario: Measure a menu whose widest row has a shortcut such as "Shift+123" under the stock theme. The DOM shortcut uses the numeric font with tabular digits, while measurement uses the regular label font. A current row also inherits bold on its shortcut in the DOM, but measurement still uses weight 400. The panel width and trailing column start can differ from the DOM.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/Menu.module.css, packages/ui/src/createDomMeasureEnv.ts
- size: function
- cause: shortcut typography is missing from the text measurement
- confidence: sure

## A narrow list can measure a one-line empty state that wraps in the DOM
- where: packages/ui-logic/src/rowList.ts:108 (measureRowList)
- scenario: Give an empty ItemList the message "No layers match this filter" and a column narrow enough for only a few words. The DOM empty state wraps and takes several lines plus padding. The measured height and empty rectangle still reserve one line, so a host laying out following controls at that height can overlap the message.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.module.css
- size: function
- cause: empty state measurement assumes a single line at every width
- confidence: sure

## In a narrow list the trailing controls can be positioned over the leading content
- where: packages/ui-logic/src/rowList.ts:133 (measureRowList)
- scenario: Measure a 70px list row with an 8px inset, 8px gaps, a 16px leading icon, and 60px of trailing controls. The label shrinks to zero but the trailing rect starts at x=2, before the leading icon at x=8. The DOM places the controls after the leading content and clips the part that does not fit.
- evidence: read
- severity: medium
- size: function
- cause: trailing controls are pinned to the right edge after the available label width is exhausted
- confidence: sure

## Right-to-left controls get left-to-right part coordinates
- where: packages/ui-logic/src/button.ts:120 (measureButton), packages/ui-logic/src/rowList.ts:128 (measureRowList), packages/ui-logic/src/menuPanel.ts:128 (measureMenuPanel)
- scenario: Measure a button with a leading icon, a list row with trailing controls, or a menu row with a shortcut inside an Arabic or Hebrew DOM subtree with dir="rtl". CSS places the first flex or grid part at the right, while the reported rectangles still put it on the left. A host using the measured rectangles gets the opposite positions from the rendered control.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/measure.ts, packages/ui/src/createDomMeasureEnv.ts
- size: design
- cause: measure environment omits inline direction
- confidence: sure

## Fractional spacing tokens can shift a menu separator off center
- where: packages/ui-logic/src/menuPanel.ts:126 (measureMenuPanel)
- scenario: Set --wzl-space-1 to 2.5px. The separator span is 6px tall and CSS starts the rule 2.5px below the span top. Measurement starts the 1px rule 3px below the top, so the HUD rule has unequal spacing above and below it.
- evidence: read
- severity: low
- size: line
- cause: flooring half the span instead of subtracting the rule thickness before centering
- confidence: sure

## DOM label measurements count whitespace that CSS collapses
- where: packages/ui-logic/src/button.ts:104 (measureButton), packages/ui-logic/src/rowList.ts:116 (measureRowList), packages/ui-logic/src/menuPanel.ts:115 (measureMenuPanel)
- scenario: Give any of these DOM controls a plain-text label such as "Save   As" or a label padded with spaces from a data source. The text hook sends the literal string to canvas measurement, which includes consecutive spaces and edge spaces in its advance width. The DOM labels use white-space: nowrap, which collapses consecutive spaces and drops the spaces at the edges of the line. Intrinsic widths and measured part positions can be too large.
- evidence: read
- severity: low
- fix: packages/ui/src/createDomMeasureEnv.ts
- size: function
- cause: text measurement bypasses CSS whitespace processing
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
