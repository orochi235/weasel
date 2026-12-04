# Findings: ui.components.part2_1

## AsyncOptions story empties its list after a pick: the chosen label becomes the next query
- where: packages/ui/src/components/ComboBox/ComboBox.stories.tsx:107 (AsyncOptions load)
- scenario: open "AsyncOptions" and pick "3001 — Brick 2 x 4". React Aria writes the option's label into the controlled `inputValue`, so `useAsyncOptions` loads with the query "3001 — Brick 2 x 4". The story's `load` filters on `p.value.startsWith(query)`, which no part matches, so `options` comes back empty. Clicking "Show options" then shows "No parts" rather than the corpus. A reference story should keep the list usable after a selection, for example by matching on the label as well as the value, or by not refetching when the text equals the selected option's label.
- evidence: read (ComboBox.stories.tsx, useAsyncOptions.ts: the query is `inputValue`, and a load runs on every change)
- severity: low
- size: line
- cause: query matched against the value, though the text fed back is the label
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
