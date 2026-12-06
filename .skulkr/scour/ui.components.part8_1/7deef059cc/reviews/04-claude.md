# Findings: ui.components.part8_1

No defect I would defend to a fixer turned up. Checked against the code each listed file calls:

- `stepsOf` (`packages/ui-input/src/sweep.ts`): the grid's `gridSteps` arithmetic stays at or below `cap` and never keeps zero of an axis that has steps.
- `repeatKeys` (`packages/ui/src/repeatKeys.ts`)
- the actions registry's `list()` / `bindingOverrides()` caching (`ActionsProvider.tsx`): `list()` already carries overrides and changes identity per tree version, so the sheet's memo is not stale.
- `describeShortcuts` overrides: they apply only to tool bindings, so nothing is applied twice.
- `keyLegendsFromFormatted`: the trailing-`+` and `Ctrl++` cases in `queryKeys`.
- `formatShortcutParts`
- `useCollapse`
- `placeSpans` / `open` (`spanLayout.ts`)

## Files read
packages/ui/src/components/Sequence/Sequence.module.css
packages/ui/src/components/Sequence/Sequence.stories.module.css
packages/ui/src/components/Sequence/Sequence.stories.tsx
packages/ui/src/components/Sequence/Sequence.tsx
packages/ui/src/components/Sequence/index.ts
packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css
packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx
packages/ui/src/components/ShortcutSheet/ShortcutSheet.tsx
packages/ui/src/components/ShortcutSheet/index.ts
packages/ui/src/components/ShortcutSheet/sheetRows.ts
packages/ui/src/components/ShortcutSheet/shortcutSheetCommand.ts
packages/ui/src/components/Sidebar/Sidebar.module.css
packages/ui/src/components/Sidebar/Sidebar.stories.module.css
packages/ui/src/components/Sidebar/Sidebar.stories.tsx
packages/ui/src/components/Sidebar/Sidebar.tsx
packages/ui/src/components/Sidebar/index.ts
packages/ui/src/components/SidebarPanel/SidebarPanel.module.css
packages/ui/src/components/SidebarPanel/SidebarPanel.stories.module.css
packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx
packages/ui/src/components/SidebarPanel/SidebarPanel.tsx
packages/ui/src/components/SidebarPanel/index.ts
packages/ui/src/components/SpanStrip/SpanMarks.tsx
packages/ui/src/components/SpanStrip/SpanSegments.tsx
packages/ui/src/components/SpanStrip/SpanStrip.module.css
packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx

<!-- done: 0 findings, files read: 25 -->
