## `width='fit'` sizes the ComboBox to each option's rendered label, but the input shows its `textValue`
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:163 (ComboBox, FitSizer call)
- scenario: `options=[{ value: '3001', label: <b>3001</b>, textValue: '3001 — Brick 2 x 4' }]` with `width="fit"`. React Aria writes the selected item's `textValue` into the `<input>`. `FitSizer`/`optionLabels` measure `o.label` (plus its icon, which the input never shows). So the column is as wide as "3001", and the selection is cut off in the input. The `width` doc promises that `fit` does not "cut a selection off once one is made". The sizer should measure `textValue ?? label` for a ComboBox, without the icon.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/components/Select/optionLabels.tsx
- size: function
- cause: sizer measures label, input shows textValue
- confidence: likely

## A load rejected with `undefined` reads as no error
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:121 (ComboBox, `loadError = null` default)
- scenario: `useAsyncOptions` stores whatever its `load` rejects with (`setLoadError(error)`, packages/ui/src/useAsyncOptions.ts:89). A `load` that calls `Promise.reject()` or `throw undefined` gives `loadError: undefined`. The destructuring default turns that into `null`. ComboBox then shows no `errorLabel`, closes on an empty collection when `filter` isn't `'none'`, and shows `emptyLabel` ("No matches") for a failed load. The props doc says a failed load is reported separately from an empty result. "Unset" and "failed with undefined" share one value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/useAsyncOptions.ts
- size: line
- cause: undefined used both as "no prop" and as an error value
- confidence: sure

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

<!-- done: 2 findings, files read: 15 -->
