# Findings: apps.draw.src.part1_1

No defect I would defend to a fixer turned up in the listed files. Leads traced and cleared:

- `ActiveSwatches` reads `toggleNone`/`swap`'s return value from inside a state updater. Cleared: `setPaints` in
  `tools/colorContext/ColorContextProvider.tsx` writes a store synchronously, so the value is set before return.
- `Editor.showFirstPage` after New/Open replaces the document. Cleared: `usePages().goTo` reads `placedPagesOf(scene)`
  live, not the rendered `placed`.
- `LoupeProvider.useThemeUiFont` returns `registerCanvasFont`'s result as an effect cleanup. Cleared: it returns a
  release function.
- `App`/`Editor` call `drawToolOptionValues()` on every render. Cleared: it memoizes per prefs store.
- `Toolbar`'s clipboard dep. Cleared: copy and cut both go through `deps.clipboard.copy()`, which refreshes Paste.
- `LayersPanel.paintChipColor` for fills. Cleared: `Fill` carries no opacity of its own, only `paint.opacity`.

## Files read
apps/draw/src/ActiveSwatches.tsx
apps/draw/src/App.tsx
apps/draw/src/CommandBar.stories.tsx
apps/draw/src/CommandBar.tsx
apps/draw/src/Editor.tsx
apps/draw/src/EditorStatusBar.tsx
apps/draw/src/LayersPanel.tsx
apps/draw/src/LoupeProvider.tsx
apps/draw/src/RightSidebar.tsx
apps/draw/src/Toolbar.tsx

<!-- done: 0 findings, files read: 10 -->
