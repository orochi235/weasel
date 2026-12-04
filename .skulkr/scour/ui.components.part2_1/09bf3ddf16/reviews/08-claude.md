# Findings: ui.components.part2_1

## A click on the already-selected option fires no `onCommit`, though Enter on it does
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:217 (ComboBoxFrame onKeyDownCapture / reverted)
- scenario: a ComboBox with `selectedKey` uncontrolled, or `inputValue` uncontrolled, and `onCommit` set; the user opens the list and clicks the option that is already selected. React Aria finds the selection unchanged and calls `onSelectionChange` only when both `selectedKey` and `inputValue` are controlled, so `onCommit` never fires. Pressing Enter on the same option fires `onCommit({ source: 'option' })` through `repickRef`. `onCommit`'s doc lists "a click on one" as a commit, so one choice gets two different answers depending on whether the mouse or the keyboard made it. `repickRef` is armed only from the Enter keydown, never from a press on a row.
- evidence: read (React Aria's same-key path is reasoned from the `repickRef` comment; node_modules not present to trace it)
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: re-pick detection wired to Enter only
- confidence: likely

## While the first load is in flight, the open list says `emptyLabel` ("No matches")
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:175 (ComboBox, renderEmptyState)
- scenario: `filter="none"` with `useAsyncOptions` (as in the AsyncOptions story). The user types the first character, the popover opens on an empty collection (`allowsEmptyCollection` is true for `'none'`), `loading` is true, and `renderEmptyState` shows "No parts" before any result has arrived. Results then replace it 600 ms later. The empty state ignores `loading`, so it tells the user there are no matches when the answer is not yet known. It should show nothing, or a pending state, while `loading` is set.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: line
- cause: empty state ignores `loading`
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
