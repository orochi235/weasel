# Findings: ui.components.part8_1

No defects I would defend to a fixer. Traced and cleared:

- `Sequence` `gridSteps`: the cap arithmetic never keeps more than `cap` cells and never slices past an axis's length, since `r * c > cap` implies `c > cap / r`. `cap = 0` and empty axes return early.
- `ShortcutSheet`: `registry.list()` and `bindingOverrides()` are both cached on `tree.version` (`packages/routing/src/interactions/actions/ActionsProvider.tsx:141-165`). The `useSyncExternalStore` snapshot is stable, and a change to an override produces a new list, which recomputes the memo.
- `queryKeys` / `keyLegendsFromFormatted`: `Ctrl+`, `Ctrl++`, `Ctrl + +` and `⇧⌘Z` split as documented.
- `framesSweep` and `rangeSweep` (`count`, a reversed range) as the stories call them: these work against `packages/ui-input/src/sweep.ts`.
- SpanStrip `inert` on a div: valid under React 19 (`package.json` pins `^19.2.4`).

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
