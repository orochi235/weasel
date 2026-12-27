## A children-based Select can call a string callback with a number
- where: packages/ui/src/components/Select/selectKey.ts:35 (useSelectKey)
- scenario: Render `<Select<string> onSelectionChange={key => key.toUpperCase()}><SelectItem id={1}>One</SelectItem></Select>` and choose One. The children API accepts the numeric id, React Aria reports it as a number, and the unchecked cast delivers it to the string callback, where it throws. The public API should enforce or validate the same key type on both sides.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/Select/selectItem.tsx
- size: design
- cause: child ids are independent of the callback's generic key type
- confidence: sure

## A named option's accessible name disappears in the trigger when supplied by reference
- where: packages/ui/src/components/Select/Select.tsx:255 (TriggerValue)
- scenario: Use an explicit SelectItem with a visible abbreviation, an external full name referenced by `aria-labelledby`, and a plain-text search key. The item forwards the reference but the selected value looks only for `aria-label`. The trigger consequently announces its drawn abbreviation or the fallback search key instead of the referenced name.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: only one form of explicit accessible name is carried into the trigger
- confidence: likely

## The ComboBox fit sizer misses option labels supplied by wrapper components
- where: packages/ui/src/components/Select/optionLabels.tsx:22 (eachOption)
- scenario: In a fit-width ComboBox, supply children such as `<FontRow family="Vermilion" />` where FontRow returns a ComboBoxItem with that label. React Aria collects and displays the item, but the fit sizer reads the wrapper's absent children and textValue. The widest option contributes no width to the input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: measurement walks caller JSX instead of the registered collection
- confidence: sure

## The over popup keeps its old correction after a layout-only change to trigger size
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:60 (AlignOverTrigger)
- scenario: Keep a center- or end-aligned select open while a sidebar expands via a CSS transition. The trigger width and its value's alignment point change without a React render or viewport resize. React Aria can reposition the popup against the resized trigger using the old cross offset, leaving the chosen label displaced from the trigger value. The correction should be measured again against the new width.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: alignment has no element resize subscription
- confidence: likely

## An icon popup can reverse the side of the selected icon when portaled from an RTL subtree
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:159 (matchOf)
- scenario: Open an icon-bearing Select inside a local `dir="rtl"` scope with a portal host outside that scope in an LTR page. The trigger puts the icon on the right of the label, while the popover's grid uses its own LTR direction and places the icon to the left. Translating one label edge cannot line up both the icon and label as the over placement promises.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx, packages/ui/src/components/Select/listbox.module.css
- size: function
- cause: trigger and portaled grid use different inline directions
- confidence: likely

## A below popup can exceed its viewport width cap
- where: packages/ui/src/components/Select/Select.module.css:131 (popover)
- scenario: Open a below Select filling an edge-to-edge mobile toolbar. Its trigger can be the full viewport width. The popover sets that width as its minimum, which takes precedence over the maximum intended to leave 12px of clearance on each side. The popup should fit within the available viewport width even when its trigger is wider.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: trigger-width minimum can exceed the viewport maximum
- confidence: sure

## Form reset leaves a read-only uncontrolled select at the edited value
- where: packages/ui/src/components/Select/selectKey.ts:32 (useSelectKey)
- scenario: In a form, mount a select with default Red, choose Green, then make the select read-only and use the form's Reset button. React Aria reports the reset key through the same handler as an ordinary pick. The held guard drops it and Green remains the visible and submitted value. Reset should restore the default while the read-only guard continues to reject user picks.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: form resets and interactive changes share a single held-state guard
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

<!-- done: 7 findings, files read: 14 -->
