## A standalone color field gives the swatch and opacity slider different accessible names
- where: packages/ui/src/components/ColorField/ColorField.tsx:215 (ColorField)
- scenario: Render a ColorField with alpha and no surrounding label or aria-label. The swatch is named "Color", but the slider is named just "Opacity", even though the field promises to name its slider after the swatch. Two unlabeled color fields compound the inconsistency.
- evidence: read
- severity: low
- size: line
- cause: missing fallback when passing the field name to OpacityRange
- confidence: sure

## Native color picker listeners survive ref detachment in React 18
- where: packages/ui/src/components/ColorField/usePickerClose.ts:22 (usePickerClose)
- scenario: Under the UI package's supported React 18 peer range, unmount a ColorField after a caller has retained its DOM input through a forwarded field ID or DOM query. React calls the ref with null and ignores its returned cleanup, so the detached node keeps the native change listener and its edit callbacks. Detachment should remove the listener and the node's picker-boundary registration.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ColorField/ColorChip.tsx
- size: function
- cause: teardown relies exclusively on React 19 ref cleanup
- confidence: sure

## Children can send a different key type than ComboBox promises its callbacks
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:103 (ComboBoxProps)
- scenario: Use ComboBox<number> with the documented children form and a ComboBoxItem id="42", and format the picked key using key.toFixed(0) in onCommit. The props and child typecheck, but a pick passes the string "42" to the numeric callback and throws. The type should prevent the mismatch or expose the actual key union for children.
- evidence: read
- severity: medium
- size: design
- cause: the children branch does not constrain keys to T
- confidence: sure

## Restoring a missing option's label overrides a controlled empty input
- where: packages/ui/src/components/ComboBox/comboBoxFrame.tsx:68 (ComboBoxFrame)
- scenario: A caller controls both the selected part and the search text. While the field is unfocused, it retains the selected part key, replaces the results with a page without that part, and clears inputValue to show a fresh search prompt. The layout effect calls setInputValue with the cached part label, which invokes onInputChange and can start an unwanted query or overwrite the parent's explicit reset. The empty controlled text should stand.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/ComboBox.tsx
- size: function
- cause: the restoration heuristic cannot distinguish an owner-supplied empty string
- confidence: sure

## Fit-width combo boxes clip the selected text they preserve after results refresh
- where: packages/ui/src/components/ComboBox/ComboBox.tsx:213 (ComboBox)
- scenario: Pick "3001 — Brick 2 x 4" in a fit-width async combo box with a short placeholder. Replace its results with an empty array while the selected key remains. ComboBoxFrame retains or restores the label when unfocused, but FitSizer now measures only the short placeholder, clipping the selection the input still displays.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ComboBox/comboBoxFrame.tsx
- size: function
- cause: intrinsic width ignores the retained selection label
- confidence: sure

## Multiple shortcut groups can hide a command's entire title on narrow screens
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:102 (shortcut group layout)
- scenario: Open the palette on a narrow phone or split-screen window and find a command with multiple shortcuts, such as Bring to Front. The shortcut groups are laid out in a single nonshrinking strip. If the strip, row padding and gaps consume the row, the title shrinks to zero. An additional disabled reason or tag makes the title disappear at a wider viewport. The title and shortcuts should remain readable as the row narrows.
- evidence: read
- severity: medium
- size: function
- cause: fixed horizontal space for shortcuts with no minimum title allocation
- confidence: likely

## Changing the width control can make both FitWidth examples use fit sizing
- where: packages/ui/src/components/ComboBox/ComboBox.stories.tsx:78 (FitWidth)
- scenario: Set the story's width arg to fit. Both rows inherit that setting, although the second is still named "Fills the row" and the story is meant to compare the two sizing modes. The first row pins its width after the spread, while the second should pin fill the same way.
- evidence: read
- severity: low
- size: line
- cause: story args override the comparison row's implicit width
- confidence: sure

## Forced colors erase the command search's focus cue
- where: packages/ui/src/components/CommandPalette/CommandPalette.module.css:28 (.input:focus)
- scenario: Use Windows High Contrast and tab into the command search. Its default outline is suppressed and its only focused-state change is the bottom border color, which the browser maps to the same system color as the unfocused border. The search should visibly indicate keyboard focus.
- evidence: read
- severity: low
- size: line
- cause: focus indicated only by an author-defined color change
- confidence: sure

## Files read

packages/ui/src/components/ColorField/ColorField.tsx
packages/ui/src/components/ColorField/index.ts
packages/ui/src/components/ColorField/readHex8.ts
packages/ui/src/components/ColorField/useColorPickBoundary.ts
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
packages/ui/src/components/ComboBox/comboBoxFrame.tsx
packages/ui/src/components/ComboBox/index.ts
packages/ui/src/components/CommandPalette/CommandPalette.module.css
packages/ui/src/components/CommandPalette/CommandPalette.stories.tsx

<!-- done: 8 findings, files read: 18 -->
