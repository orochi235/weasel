## Clicking the already-selected option commits nothing unless both `selectedKey` and `inputValue` are controlled, while Enter on it does
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:240 (ComboBoxFrame onKeyDownCapture / ComboBox onSelectionChange)
- scenario: `onCommit` set, selection uncontrolled or only one of `selectedKey`/`inputValue` controlled (e.g. the AsyncOptions story: `inputValue` controlled, `selectedKey` not). Pick "3001", reopen the list, click "3001" again → React Aria does not call `onSelectionChange` for a same-key pick unless both are controlled, and the re-pick bookkeeping (`repickRef`) is only armed by Enter, so no commit fires. Pressing Enter on the same highlighted option does commit (`repickRef` → `reverted`). `onCommit`'s doc promises a commit for "a click on one"; the two input paths answer the same re-pick differently.
- evidence: read
- severity: low
- size: function
- cause: re-pick detection wired only to the Enter path, not to option presses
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
