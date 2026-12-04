# Findings: ui.components.part2_1

## Tab on a held (disabled) highlighted ComboBox option selects it, bypassing the Enter guard
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:224 (ComboBoxFrame onKeyDownCapture)
- scenario: open the list, arrow onto an option rendered `disabled` (held: `heldItemProps` keeps it focusable), press Tab. React Aria's `useComboBox` keydown handles `'Enter'` and `'Tab'` in one case and calls `state.commit()`, which does `setSelectedKey(focusedKey)` directly. The capture handler returns early for any key but Enter, so only Enter is stopped on a held row; Tab selects the disabled option, fires `onSelectionChange(key)` and `onCommit({source:'option'})`. A disabled row must never become the selection.
- evidence: read (React Aria's Tab-commits behavior is from memory of `useComboBox`; node_modules absent)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: line
- cause: held-row guard keyed on Enter only
- confidence: likely

## Tab with no highlighted option fires a phantom option commit when selectedKey and inputValue are both controlled
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:224 (ComboBoxFrame onKeyDownCapture) / :141 (onSelectionChange)
- scenario: `selectedKey` and `inputValue` both controlled (the `useAsyncOptions` pairing in the AsyncOptions story, plus `selectedKey`), a selection exists, the user focuses the input and presses Tab to move on. React Aria's Tab runs `state.commit()` → `commitSelection()`, which with both controlled calls `onSelectionChange(selectedKey)`. `revertingRef` is only set on Escape, Enter-with-no-focus and blur capture; the Tab keydown arrives before the blur, so `revertingRef` is false and `onCommit({source:'option', key})` fires though nobody picked anything. The same handler exists precisely to suppress this for Enter.
- evidence: read (React Aria behavior from memory; node_modules absent)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: revert guard covers Enter/Escape/blur, not Tab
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

<!-- done: 2 findings, files read: 15 -->
