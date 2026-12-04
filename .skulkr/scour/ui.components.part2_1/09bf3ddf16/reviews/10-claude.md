## ComboBoxItem derives no textValue from a numeric label, unlike SelectItem, so filtering hides every numeric option
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:298 (ComboBoxItem)
- scenario: `<ComboBox options={[{ value: 8, label: 8 }, { value: 12, label: 12 }]} />` (a font-size picker), user types `1`. `typeof children === 'string'` is false for a number, so `textValue` is undefined; the children are wrapped in spans, so React Aria reads the row's text as `''`, the default `'contains'` filter matches nothing and the list empties (and React Aria warns per row). `SelectItem`'s `textValueOf` (Select/selectItem.tsx:80) answers the same question by also accepting numbers, so one label works in `Select` and fails in `ComboBox`. Should derive `String(children)` for numbers too, through one shared helper.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/components/Select/selectItem.tsx
- size: line
- cause: duplicate textValue derivation, numbers dropped in one copy
- confidence: likely

## Canceling an opacity drag hands onInput a percent-rounded alpha, not the color the drag began from
- where: packages/ui/src/components/ColorField/ColorField.tsx:126 (ColorField, OpacityRange onInput/onCancel)
- scenario: `value="#ff000001"` with `alpha`, live-preview consumer. User drags the opacity slider, presses Escape. InlineRange's cancel sends the start value back through `onValueInput` (InlineRange.edit.test "Escape cancels a drag: the start value goes back to onValueInput"), but OpacityRange works in whole percents (`Math.round(value * 100)` → 0), so ColorField calls `onInput('#ff000000')` and then `onCancel`. `onCancel`'s doc promises "after `onInput` got its starting color back"; the consumer's preview is left at alpha 00 instead of 01 (any byte that doesn't survive byte→percent→byte, e.g. 0x01, 0x03, 0xFE, is altered). The restore should send the exact starting color (`compose(visibleRgb, alpha01)`), e.g. by ColorField sending the start itself on cancel rather than echoing the rounded value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorField.tsx, packages/ui/src/components/OpacityRange/OpacityRange.tsx
- size: function
- cause: cancel restore passes through 1% quantization
- confidence: likely

## ComboBox treats a `loadError` of `undefined` as no error
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:120 (ComboBox, `loadError = null` default)
- scenario: `useAsyncOptions` stores whatever the load rejected with (`setLoadError(error)`, useAsyncOptions.ts:89), typed `unknown | null`. A `load` doing `Promise.reject()` (or throwing `undefined`) sets `loadError` to `undefined`; the destructuring default turns it into `null`, so `errorLabel` never shows, the empty state reads "No matches", and with `filter='contains'` the popover closes on the empty list. A failed load should show `errorLabel` whatever the rejection value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/useAsyncOptions.ts
- size: line
- cause: undefined conflated with "no error"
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

<!-- done: 3 findings, files read: 15 -->
