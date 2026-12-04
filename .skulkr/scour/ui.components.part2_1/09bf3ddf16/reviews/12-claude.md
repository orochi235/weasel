## A read-only or held ComboBox still fires a text `onCommit` on Enter
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:236 (ComboBoxFrame onKeyDownCapture)
- scenario: `<ComboBox allowsCustomValue readOnly onCommit={…} />`, or one disabled with a `disabledReason` (which `racHold` maps to React Aria's `isReadOnly`, so it stays focusable). Focus the input, which holds text such as the selected option's label, and press Enter. The popover cannot open, so `focused` is null, and the handler calls `onCommitText(text)`: `onCommit({ source: 'text', text })` fires from a control that refuses changes, and the consumer applies an edit it should never get. The handler should do nothing while the field is held (`hold.access.state !== 'enabled'`), the way React Aria refuses the change itself.
- evidence: read (traced `useRacHold` → `racHold` → `isReadOnly`; the capture handler never checks the hold)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: line
- cause: commit path bypasses the hold
- confidence: likely

## A load that rejects with no reason shows no error
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:120 (ComboBox props destructuring, `loadError = null`)
- scenario: `useAsyncOptions` stores whatever the load rejected with (`setLoadError(error)`, useAsyncOptions.ts:89), so a `load` that calls `Promise.reject()` or `reject()` with no argument leaves `loadError === undefined`. The ComboBox's default parameter turns `undefined` into `null`, so `errorLabel` is never drawn, `allowsEmptyCollection` stays off under `filter='contains'`, and the failed load looks like "No matches". "No error" and "an error whose value is undefined" are one value in this API; the ComboBox reads it one way and the hook's `unknown | null` contract the other.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/useAsyncOptions.ts
- size: function
- cause: undefined error value collapses into the "no error" default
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
