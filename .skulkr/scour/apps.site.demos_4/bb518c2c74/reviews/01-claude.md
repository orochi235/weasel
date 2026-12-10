# Findings: apps.site.demos.part2_2

No defects found that I would defend to the fixer. Candidates checked and ruled out:

- GesturesDemo threshold mode, release outside the canvas leaving `pointer.current` set: `startThresholdDrag` captures the pointer at the press by default (`packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts:94`), so the release still reaches the canvas, and `onLostPointerCapture` clears the pointer on cancel.
- HudContextMenuDemo menu action ids (`duplicate`, `delete`, `reorder.*`, `selectAll`, `undo`, `redo`): each is registered by `presets.edit`, `presets.arrange` or the baseline actions.
- IngestionDemo picker cancel: `openFilePicker` resolves `[]` on cancel and never rejects.
- ImageDemo / Kernel3dDemo calling a tool hook above `WeaselProvider`: `useImageTool` is a pure `useMemo` over `defineTool`, with no context read.
- GeomDemo flatten and split calls: these match the signatures of `flattenCubicWithArcLen` and `splitCubicAt` in `packages/geom/src`.

## Files read
apps/site/demos/GeomDemo.tsx
apps/site/demos/GestureGrammarDemo.module.css
apps/site/demos/GestureGrammarDemo.tsx
apps/site/demos/GesturesDemo.draw.ts
apps/site/demos/GesturesDemo.tsx
apps/site/demos/HandleLockLabDemo.module.css
apps/site/demos/HandleLockLabDemo.tsx
apps/site/demos/HandleSnapLabDemo.tsx
apps/site/demos/HistoryDemo.module.css
apps/site/demos/HistoryDemo.tsx
apps/site/demos/HudContextMenuDemo.tsx
apps/site/demos/HudDemo.tsx
apps/site/demos/HudGalleryDemo.tsx
apps/site/demos/IconsDemo.module.css
apps/site/demos/IconsDemo.tsx
apps/site/demos/ImageDemo.tsx
apps/site/demos/IngestionDemo.tsx
apps/site/demos/InsertDemo.tsx
apps/site/demos/Kernel3dDemo.module.css
apps/site/demos/Kernel3dDemo.tsx
apps/site/demos/KeymapDemo.module.css

<!-- done: 0 findings, files read: 21 -->
