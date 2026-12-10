# Findings: apps.site.demos.part2_2

No defects found that I would defend to a fixer. Candidates checked and dismissed:

- GesturesDemo threshold mode never calls `setPointerCapture`, so a release off the canvas might leave `pointer.current` stuck. `startThresholdDrag` captures at press on the origin (the canvas) by default, so the canvas still gets the `pointerup`.
- Kernel3dDemo `toScreen` near-plane clip: a point with `z + w >= 0` is in front of the near plane, so `w > 0` there. The `w > 0` guard is correct.
- IngestionDemo picker cancel: `openFilePicker` resolves `[]`, never rejects.
- HudGalleryDemo unmounting while the bitmap is pending: the `canceled` flag closes the bitmap.
- HistoryDemo add/remove inside a session that is then discarded: `end` clears a stale selection.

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
