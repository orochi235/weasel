# Findings: apps.draw.src.part1_1

No defects I would defend to a fixer. I checked these candidates and set each one aside:

- `LayersPanel.tsx` keeps `docSelected` set while the canvas selects something. Not a defect: `useDocumentState.ts:23` clears it whenever there is a selection.
- `EditorStatusBar.tsx` group count could go stale. Not a defect: `useScene` subscribes `App` to the scene's version, and `Editor` and the status bar re-render under it.
- `App.tsx` and `Editor.tsx` call `drawToolOptionValues()` separately and could get two different stores. Not a defect: `toolOptions.ts` caches the result per prefs store.
- `LoupeProvider.tsx` passes inline `useLoupe` handlers that are new on every render. Not a defect: `useLoupe` holds them through `useLatest` and does not rebuild.
- `Toolbar.tsx` reports the clipboard as empty only after a copy. Not a defect: `ClipboardDep` has only `copy`, `paste` and `isEmpty`, and cut goes through `copy`.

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
