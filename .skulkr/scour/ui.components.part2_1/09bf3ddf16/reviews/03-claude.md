## A read-only (or reason-held) ComboBox with `allowsCustomValue` still commits its text on Enter
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:245 (ComboBoxFrame onKeyDownCapture)
- scenario: `<ComboBox readOnly allowsCustomValue onCommit={…} inputValue="foo" />` (or `disabled disabledReason="…"`, which `racHold` turns into React Aria's `isReadOnly`, keeping the input focusable). Focus the input, press Enter: the list cannot open, so `focused` is null, and the capture handler calls `onCommitText('foo')` → `onCommit({ source: 'text', text: 'foo' })`. A held control should commit nothing; React Aria refuses the change but the kit's own commit path never checks the hold.
- evidence: read (racHold.ts:19-23 maps a reachable hold to `isReadOnly`; onKeyDownCapture has no access check)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: line
- cause: kit-side commit bypasses read-only state
- confidence: sure

## Tab on a highlighted held (disabled) option selects and commits it
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:240 (ComboBoxFrame onKeyDownCapture)
- scenario: options `[Red, Green (disabled), Blue]`; ArrowDown twice lands on Green (held items stay focusable via `disabledBehavior: 'selection'`), then Tab. React Aria's `useComboBox` runs `state.commit()` for Tab as for Enter, and `commit()` calls `setSelectedKey(focusedKey)`, which does not check disabled keys, so `onSelectionChange('g')` and `onCommit({ source: 'option', key: 'g' })` fire. The guard against committing a held option only intercepts `e.key === 'Enter'`; `docs/unruled.md` (2026-11-18) rules that a disabled item is never chosen. `ComboBox.held.test.tsx` covers Enter and click, not Tab.
- evidence: read (kit code); React Aria's Tab→commit path from memory of `@react-aria/combobox`, no node_modules in the tree
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx, packages/ui/src/components/ComboBox/ComboBox.held.test.tsx
- size: line
- cause: held-option guard covers Enter only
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
