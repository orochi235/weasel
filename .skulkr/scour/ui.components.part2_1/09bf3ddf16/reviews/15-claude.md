## A click on the already-selected option commits nothing unless both `selectedKey` and `inputValue` are controlled, while Enter on it does
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:224 (ComboBoxFrame onKeyDownCapture / reverted)
- scenario: uncontrolled (or `selectedKey`-only) ComboBox with `onCommit`, option "Red" selected; open the list and click "Red". React Aria does not report a re-selection of the selected key unless both `selectedKey` and `inputValue` are controlled (the reason `repickRef` exists), and the repick path is armed only from the Enter key handler. So Enter on "Red" fires `onCommit({source:'option', key:'r'})`, but a click on the same row fires nothing. The `onCommit` doc promises "a click on one" commits; the same gesture is answered two ways depending on the input device and on which props are controlled.
- evidence: read
- severity: medium
- size: function
- cause: repick detection only wired to Enter, not to option press
- confidence: likely

## `alpha={false}` drops a held color's alpha on the first pick
- where: packages/ui/src/components/ColorField/ColorField.tsx:79 (compose / pickRgb)
- scenario: `<ColorField value="#ff000080" onChange={…} />` with no `alpha`. The chip shows `#ff0000`. Picking green emits `#00ff00`, so the color silently goes from 50% to fully opaque. `value` documents `#rrggbbaa` as accepted input, and `alphaDisabled` exists for consumers that drop alpha, so a consumer without the slider still expects the alpha it already holds to survive a hue change. Composing with `alpha01` whenever `alpha01 < 1` would keep it.
- evidence: read
- severity: low
- size: line
- cause: compose ignores held alpha when the slider is hidden
- confidence: likely

## A load rejected with `undefined` reads as "no error": no `errorLabel`, and the popover closes on an empty list
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:124 (ComboBox, `loadError = null` default)
- scenario: `useAsyncOptions` passes the rejection reason straight into `loadError`. A `load` that calls `Promise.reject()` or `reject(undefined)`, or an aborted fetch wrapper that rejects bare, sets `loadError` to `undefined`. The destructuring default turns that into `null`, so `loadError !== null` is false: no alert, `emptyLabel` shows instead of `errorLabel`, and with `filter='contains'` the popover closes on the empty collection. The failure is invisible.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/useAsyncOptions.ts
- size: line
- cause: undefined used as both "no error" and an error value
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

<!-- done: 3 findings, files read: 15 -->
