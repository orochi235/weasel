# Findings: apps.draw.src.part1_1

No defects I would defend to a fixer. I checked these candidates and ruled each one out:

- `drawToolOptionValues()` is called on every render in App.tsx and memoized in Editor.tsx. It holds one value per prefs store (toolOptions.ts:8), so both calls get the same object.
- `registerCanvasFont` returns a cleanup function (packages/font/src/dynamic/dynamicAtlas.ts:119), so `useThemeUiFont`'s effect releases the font correctly.
- `showFirstRunNotice` writes its key before showing the toast, so a double-run effect shows it once.
- The `clipboard` dep's `paste(at?)` matches `useClipboardOps`'s `paste(at?: WorldPoint)`.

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
