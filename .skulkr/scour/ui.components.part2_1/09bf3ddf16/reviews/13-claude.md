## ComboBox reports a Tab out of a controlled field as an option commit nobody made
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:278 (ComboBoxFrame onKeyDownCapture), :147 (onSelectionChange)
- scenario: `selectedKey` and `inputValue` both controlled (as in ComboBox.test.tsx:102), `allowsCustomValue` unset, `'r'` selected. User types `xy` (or nothing) and presses Tab with no option highlighted. React Aria's `useComboBox` handles Tab like Enter (`case 'Enter': case 'Tab': state.commit()`), and with both props controlled `commitSelection` reports the unchanged selection through `onSelectionChange('r')`. `onKeyDownCapture` sets `revertingRef` only for Escape and Enter, and `onBlurCapture` fires after the keydown, so `revertingRef` is false and `onCommit({ source: 'option', key: 'r' })` fires for a revert, the same spurious commit the blur and Escape paths were guarded against. It should commit nothing, as blur does.
- evidence: read (React Aria's Tab handling recalled from its source; node_modules is absent here)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, ComboBox.test.tsx
- size: line
- cause: Tab missing from the revert guard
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
