## A controlled select cannot observe a form reset to an empty selection

- where: packages/ui/src/components/Select/selectKey.ts:35 (useSelectKey)
- scenario: Mount a named select with controlled `selectedKey={null}`, store picks through `onSelectionChange`, then choose Green and call the form's native reset. React Aria reports null, but the wrapper updates only uncontrolled state and suppresses the callback, leaving Green selected. The controlled owner needs to receive the reset value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: nullable reset value excluded from the callback contract
- confidence: sure

## Explicit rows can send a key outside the select's declared value type

- where: packages/ui/src/components/Select/Select.tsx:72 (SelectProps)
- scenario: Use `Select<'red' | 'green'>` with explicit children and mistype a row as `<SelectItem id="gren">Green</SelectItem>`. The row and a callback that indexes a red/green record both typecheck. Choosing Green delivers `"gren"` to that callback, so the lookup yields undefined despite the declared key union.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/selectKey.ts, packages/ui/src/components/Select/selectItem.tsx
- size: design
- cause: explicit row source is independent of the declared key type
- confidence: sure

## Choosing an empty-string option hides the field's required semantics

- where: packages/ui/src/components/Select/Select.tsx:185 (Select)
- scenario: In a required Frequency field with an explicit None option keyed by the empty string, choose None. The field can now submit, as intended, but React Aria receives `isRequired={false}`, so the control stops exposing the required state. Choosing another valid option exposes it again even though the field requirement never changed.
- evidence: read
- severity: low
- size: design
- cause: native placeholder workaround overrides the entire required state
- confidence: likely

## Rich SelectItem labels can omit the text required for keyboard search

- where: packages/ui/src/components/Select/selectItem.tsx:56 (SelectItemProps)
- scenario: Use `<SelectItem id="green"><em>Green</em></SelectItem>` to emphasize a row. The public props accept the JSX label without `textValue`, and `textValueOf` passes undefined to React Aria, whose item children include the checkmark and a label wrapper. Typing Green cannot find the row. An icon-only label also loses the fallback accessible name.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/listOption.ts
- size: design
- cause: the types allow rich labels without their documented text equivalent
- confidence: sure

## The fit sizer misses explicit rows returned by wrapper components

- where: packages/ui/src/components/Select/optionLabels.tsx:22 (eachOption)
- scenario: Use a fitted ComboBox with a child such as `<PaperSizeRow />`, where the wrapper returns a ComboBoxItem with `textValue="International A4"`. React Aria collects the option and commits that text to the input. The sizer sees the wrapper element's props, which have neither children nor textValue, and budgets no space for the text.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: design
- cause: measures declarative input elements before the collection resolves their rows
- confidence: sure

## A wide trigger overrides the below popup's viewport width cap

- where: packages/ui/src/components/Select/Select.module.css:131 (.popover without data-align)
- scenario: Place a fill-width select in a mobile settings panel spanning a 390px viewport, with `popup="below"` or with nothing selected. Its popup minimum becomes 390px while its maximum is 366px. CSS resolves the conflict in favor of the minimum, so the popup cannot fit between the 12px viewport gutters and can extend past the viewport even when every option label is short.
- evidence: read
- severity: medium
- size: line
- cause: trigger-width minimum can exceed the viewport maximum
- confidence: sure

## Icon rows align the wrong text edge when the portal reverses direction

- where: packages/ui/src/components/Select/alignOverTrigger.tsx:157 (matchOf)
- scenario: Render a right-to-left select in an RTL region and set `portalContainer={null}` on an LTR page. Give its short selected option an icon and add a much longer option. The grid stretches the selected label's cell across the label column, with the text at the LTR start. The nudge matches the cell's right edge to the trigger's RTL text edge, so the selected label appears displaced by the slack in the cell.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/listbox.module.css
- size: function
- cause: horizontal alignment measures a stretched grid cell and ignores its actual text edge
- confidence: likely

## An open popup keeps stale alignment when an option's size changes without a render

- where: packages/ui/src/components/Select/alignOverTrigger.tsx:61 (AlignOverTrigger)
- scenario: Open an over-trigger Select whose selected row is below an option with an image. If that image finishes loading after opening and expands its row, the selected row moves down inside the list, but React receives no new render or viewport resize. The alignment offset still uses the row's pre-load position, so it no longer sits over the trigger.
- evidence: read
- severity: medium
- size: function
- cause: layout measurements are invalidated by renders and window resizes only
- confidence: likely

## Files read

packages/ui/src/components/Select/Select.fontOptions.stories.module.css
packages/ui/src/components/Select/Select.fontOptions.stories.tsx
packages/ui/src/components/Select/Select.module.css
packages/ui/src/components/Select/Select.stories.module.css
packages/ui/src/components/Select/Select.stories.tsx
packages/ui/src/components/Select/Select.tsx
packages/ui/src/components/Select/alignOverTrigger.tsx
packages/ui/src/components/Select/collectionRows.tsx
packages/ui/src/components/Select/index.ts
packages/ui/src/components/Select/listbox.module.css
packages/ui/src/components/Select/optionLabels.tsx
packages/ui/src/components/Select/selectItem.tsx
packages/ui/src/components/Select/selectKey.ts
packages/ui/src/components/Select/selectOpen.ts

<!-- done: 8 findings, files read: 14 -->
