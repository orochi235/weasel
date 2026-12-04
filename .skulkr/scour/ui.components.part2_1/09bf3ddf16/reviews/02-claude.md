## A load that rejects with `undefined` shows no error: ComboBox reads an undefined `loadError` as "no error"
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:117 (ComboBox, `loadError = null` default) and :133, :155, :158
- scenario: `useAsyncOptions` stores whatever the load rejected with (`setLoadError(error)`, packages/ui/src/useAsyncOptions.ts:89), so a `load` that calls `reject()` or throws `undefined` sets `loadError` to `undefined`. The consumer passes `loadError={async.loadError}` (as the AsyncOptions story does). ComboBox's destructuring default turns `undefined` into `null`, so every `loadError !== null` check reads it as no error: no `errorLabel` alert, `emptyLabel` ("No matches") is shown instead, and with `filter='contains'` `allowsEmptyCollection` stays false, so the popover closes on the empty list. It should show `errorLabel`. The hook and the component disagree on what "no error" is: the hook uses `null` alone, the component treats `undefined` the same as `null`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/useAsyncOptions.ts
- size: function
- cause: undefined rejection reason collapsed into the "no error" sentinel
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

<!-- done: 1 findings, files read: 15 -->
