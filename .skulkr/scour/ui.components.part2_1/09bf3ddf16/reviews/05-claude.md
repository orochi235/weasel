## Tab on a highlighted held (disabled) ComboBox option goes through React Aria's commit, which the Enter guard blocks
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:228 (ComboBoxFrame onKeyDownCapture)
- scenario: open the list, arrow onto a `disabled` option (held through `disabledBehavior: 'selection'`, so focus lands on it), press Tab. React Aria's `useComboBox` handles Tab exactly like Enter (`case 'Enter': case 'Tab': … state.commit()`), and `commit()` with an open list and a focused key calls `setSelectedKey(focusedKey)`. The handler returns early unless `e.key === 'Enter'`, so the held-key guard never runs for Tab. The selection is cleared or moved and the list closes on a row the kit promises is never chosen (docs/unruled.md 2026-11-18: ComboBox "land[s] their arrow keys on a disabled item and never choose[s] it"). It should refuse the commit, as it does for Enter.
- evidence: read (the kit code; React Aria's Tab→commit path recalled from its source, no node_modules in tree)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: Enter-only key filter; Tab shares React Aria's commit path
- confidence: likely

## Tab with no option highlighted reports a spurious option commit when selectedKey and inputValue are both controlled
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:224 (ComboBoxFrame onKeyDownCapture) and :151 (onSelectionChange)
- scenario: a ComboBox with `selectedKey` and `inputValue` both controlled, with an option selected. The user edits the text (no row highlighted, or the list closed) and presses Tab. React Aria's Tab runs `state.commit()` → `commitSelection()`, which in fully controlled mode calls `onSelectionChange(selectedKey)` (the case `revertingRef`'s doc comment describes for blur, Escape and Enter). `revertingRef` is set only for Escape, Enter and blur capture. Tab's keydown runs before the blur, so the flag is still false and `onCommit({ source: 'option', key })` fires for an option nobody picked. Expected: nothing commits, as with Enter, Escape and blur.
- evidence: read (React Aria's commitSelection-in-controlled-mode behavior is the one the code's own comment relies on)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: line
- cause: revert flag not set on Tab
- confidence: likely

## Tab commits a highlighted option to onCommit but never commits typed text, and the onCommit docs cover neither case
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:219 (ComboBoxFrame onKeyDownCapture); docs at :80
- scenario: `allowsCustomValue` with `onCommit`. Type "3009" (no row highlighted) and press Tab: React Aria runs `commitCustomValue()` and focus leaves, but `onCommitText` runs only on Enter, so `onCommit` never hears the typed value. Arrow onto a row and press Tab instead: `setSelectedKey` → `onSelectionChange` → `onCommit({ source: 'option' })`. The one key commits one kind of value and silently drops the other. The prop's doc lists only Enter and click.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: commit paths keyed on Enter only
- confidence: likely

## A width='fit' ComboBox widens while loading, displacing its neighbors
- where: packages/ui/src/components/ComboBox/ComboBox.module.css:107 (.fit .frame:has(input[aria-busy='true'])::after)
- scenario: a `width="fit"` ComboBox in a toolbar row with `loading` toggling on each keystroke (useAsyncOptions). The spinner is placed in grid column 3, an implicit `auto` track beyond `grid-template-columns: auto auto`, on a `width: fit-content` frame. Every request adds 10px plus `--wzl-space-2` to the field's width, and the neighbors reflow on each request start and end. The `fill` layout absorbs the spinner inside a fixed width. Expected: the spinner takes reserved space or overlays the input, so the width stays put.
- evidence: read
- severity: low
- size: line
- cause: spinner adds an implicit grid track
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

<!-- done: 4 findings, files read: 15 -->
