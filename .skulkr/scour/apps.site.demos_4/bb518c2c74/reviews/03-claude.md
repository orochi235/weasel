# Findings: apps.site.demos.part2_2

No defect I would defend to a fixer. Traced and cleared along the way:
- GesturesDemo's threshold mode: `startThresholdDrag` opens a pointer session that captures on the canvas, so the canvas's `onPointerUp` always clears `pointer.current`.
- GestureGrammarDemo's drag emit (a `pointerdown` with no `stage`) matches `drag` specs per `packages/gestures/src/ui/match.ts:187`.
- IngestionDemo: `openFilePicker` resolves `[]` on cancel and never rejects.
- Kernel3dDemo: near-plane clipping in `toScreen` and back-face culling via face-center offset are correct for scaled and rotated boxes.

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
