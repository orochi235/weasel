## The trigger-width minimum can override the popup’s viewport cap
- where: packages/ui/src/components/Select/Select.module.css:132 (.popover:not([data-align]))
- scenario: A fill-width Select spans a full-width mobile toolbar. Open it with popup="below" or with no selection → the trigger-width minimum wins over the 100vw minus 24px maximum, so shifting the popup cannot keep it inside both viewport gutters. The popup should shrink to the available width and ellipsize its rows.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: minimum width exceeds maximum width
- confidence: sure

## The children API can send a string to a numeric selection handler
- where: packages/ui/src/components/Select/selectKey.ts:35 (useSelectKey)
- scenario: Render Select<number> with an explicit SelectItem id="1" and an onSelectionChange handler that formats the value with toFixed. This typechecks. Choosing the row sends the string "1" to the handler and throws. The row key and callback should agree, or the API should reject this combination.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/Select/selectItem.tsx
- size: design
- cause: children row IDs are independent of the callback key type
- confidence: sure

## Removing a selected empty-string option leaves a required select exempt from validation
- where: packages/ui/src/components/Select/Select.tsx:185 (Select)
- scenario: A required Select starts with the empty-string “None” option selected. A configuration change removes “None” from the supplied options, leaving “Daily” as the sole option → the trigger has no selected item, but shownKey is still the empty string and the wrapper still disables required validation. The form should require a current selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: required exception checks the stored key without checking row membership
- confidence: sure

## A portaled icon list can put the icon on the opposite side of its trigger label
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:159 (matchOf)
- scenario: An RTL toolbar contains an icon-bearing Select and portals its list to an LTR host → the icon precedes the label on the right in the trigger and on the left in the popup. The nudge can match one edge, but can't land both the selected label and icon over their trigger counterparts. The aligned icon grid should follow the trigger’s direction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/listbox.module.css
- size: function
- cause: icon grid order follows portal direction independently of the trigger
- confidence: sure

## An open over-trigger popup keeps stale alignment after layout-only changes
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:168 (useViewportResizes)
- scenario: Open a right-aligned Select in a flexible toolbar, then let an adjacent sibling expand through a CSS transition without changing the viewport → the value’s right edge moves relative to the trigger’s start edge, but the popup retains the old crossOffset even if its anchor position is updated. The selected row should follow the value’s new text edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: remeasurement observes viewport resize events only
- confidence: sure

## A fitted ComboBox misses chosen text from wrapped option components
- where: packages/ui/src/components/Select/optionLabels.tsx:21 (eachOption)
- scenario: A fit-width ComboBox uses an ordinary reusable option component that returns ComboBoxItem with textValue="3001 — Brick 2 x 4", taking its item data as props and no children → selecting it displays the full text in the input, but the sizer reads children and textValue off the wrapper element and measures nothing for that row. Wrapped options should count toward fit width like direct items do.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: design
- cause: sizer inspects unrendered JSX instead of the built option collection
- confidence: sure

## A selected disabled default cannot be restored by form reset
- where: packages/ui/src/components/Select/selectKey.ts:32 (useSelectKey)
- scenario: A form starts with a legacy option selected by default and marks it disabled so users can switch away but cannot choose it again. Choose an enabled option and reset the form → React Aria requests the original default, but pick treats the reset as a user pick of a held row and rejects it. The form should restore its initial value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: form reset and user selection share the held-row veto
- confidence: sure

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

<!-- done: 7 findings, files read: 14 -->
