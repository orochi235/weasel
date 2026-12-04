## A read-only (or reason-held) ComboBox still fires a text commit on Enter
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:236 (ComboBoxFrame onKeyDownCapture)
- scenario: `<ComboBox allowsCustomValue readOnly onCommit={…} />` (or `disabled` with a `disabledReason`, which `racHold` maps to React Aria's read-only, keeping it focusable). The user focuses the input and presses Enter: the menu is not open, so `focused` is null, and `onCommitText(e.currentTarget.value)` fires `onCommit({ source: 'text', text })` with the current text. A held control should refuse changes; React Aria's `isReadOnly` does not stop the capture handler, and `ComboBoxFrame` is never told about the hold.
- evidence: read (racHold.ts:19-23 maps reachable holds to `isReadOnly`; ComboBoxFrame has no access check)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: line
- cause: commit path ignores hold state
- confidence: likely

## Clicking the already-selected option commits nothing, while Enter on it commits
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:146 (ComboBox onSelectionChange) / :248 (repickRef path)
- scenario: uncontrolled (or `selectedKey`-only controlled) ComboBox with `onCommit`, option "Red" selected. Open the list and press Enter on "Red": `repickRef` is set in the capture handler and `reverted` calls `onCommitOption`, so `onCommit({ source: 'option', key: 'r' })` fires. Open the list and click "Red" instead: React Aria reports no selection change for the same key (the comment on `repickRef` says it only does so when both `selectedKey` and `inputValue` are controlled), and there is no click counterpart to `repickRef`, so `onCommit` never fires. `onCommit`'s doc promises a commit on "a click on one"; the same user act is answered two ways depending on keyboard vs pointer.
- evidence: read (reasoned from the repick comment; not run)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: repick detection is keyboard-only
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
