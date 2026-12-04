# Findings: ui.components.part2_1

## Tab on a highlighted held (disabled) ComboBox option selects it; only Enter is guarded
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:228 (ComboBoxFrame onKeyDownCapture)
- scenario: open the list, arrow onto an option rendered with `disabled` (held: `isDisabled` + `disabledBehavior: 'selection'`, so focus can land on it), press Tab. React Aria's `useComboBox` handles `'Enter'` and `'Tab'` in one case and calls `state.commit()`, which with the list open and a focused key calls `setSelectedKey(focusedKey)` directly, bypassing the SelectionManager's disabled check. The held key becomes the selection (or the selection is cleared, per the Enter guard's own comment), `onSelectionChange` fires, and since `revertingRef` is false `onCommit({ source: 'option', key: <held key> })` fires for a row the user cannot choose. The capture handler returns at `if (e.key !== 'Enter') return;` before the `isHeldKey` guard, so Enter is blocked and Tab is not: one decision answered two ways.
- evidence: read (ComboBox.tsx, heldItem.ts); React Aria's Tab handling recalled from @react-aria/combobox source, not opened (no node_modules in this tree)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: line
- cause: held-row guard keyed on Enter only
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
