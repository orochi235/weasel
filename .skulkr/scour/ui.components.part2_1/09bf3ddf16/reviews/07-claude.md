## ComboBoxItem derives no textValue from a numeric label, unlike SelectItem, so numeric options neither filter nor fill the input
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:298 (ComboBoxItem)
- scenario: `<ComboBox options={[{ value: 12, label: 12 }, { value: 14, label: 14 }]} />` (font sizes, counts) with no `textValue`. `typeof children === 'string'` is false for a number, so `textValue` is undefined; the row's rendered children are the wrapper `<span>`, so React Aria reads the item's text as `''`. Typing "1" with the default `'contains'` filter matches no option, and choosing one leaves the input empty (React Aria writes the selected item's textValue into it). `SelectItem`'s `textValueOf` (packages/ui/src/components/Select/selectItem.tsx:80) answers the same question and does stringify numbers, so the two lists disagree on one decision.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/components/Select/selectItem.tsx
- size: line
- cause: duplicated textValue derivation; ComboBox copy omits numbers
- confidence: likely

## Files read
packages/ui/src/components/ColorField/ColorField.tsx
packages/ui/src/components/ColorField/index.ts
packages/ui/src/components/ColorField/usePickerClose.ts
packages/ui/src/components/ColorModeControl/ColorModeControl.stories.module.css
packages/ui/src/components/ColorModeControl/ColorModeControl.stories.tsx
packages/ui/src/components/ColorModeControl/ColorModeControl.tsx
packages/ui/src/components/ColorModeControl/colorModes.ts
packages/ui/src/components/ColorModeControl/index.ts
packages/ui/src/components/ComboBox/ComboBox.module.css
packages/ui/src/components/ComboBox/ComboBox.stories.module.css
packages/ui/src/components/ComboBox/ComboBox.stories.tsx
packages/ui/src/components/ComboBox/ComboBox.tsx
packages/ui/src/components/ComboBox/index.ts
packages/ui/src/components/CommandPalette/CommandPalette.module.css
packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx

<!-- done: 1 findings, files read: 15 -->
