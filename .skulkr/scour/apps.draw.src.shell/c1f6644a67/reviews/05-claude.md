# Findings: apps.draw.src.part1_1

No defect survived checking. These candidates were traced and cleared:

- The status bar's `groupCount` and the Layers rows going stale: cleared. `useScene` subscribes `App` to the scene's version, so `App`, `Editor` and its children re-render on every scene change.
- `drawToolOptionValues()` and `drawPrefs()` being called on every render: cleared. Both return one store and keep returning it.
- The clipboard ops being rebuilt every render: cleared. `useClipboardOps` reads its options through `useLatest`.
- The loupe taking only the first family of `--wzl-font-ui` and dropping its fallbacks: cleared. The default first family, Oswald, is declared in theme's `faces.css`, and taking only the first family is what the function documents.
- `registerCanvasFont` cleanup in `useThemeUiFont`: cleared. It returns a release that keeps a hold count.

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
