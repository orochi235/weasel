## Gesture pad stays stuck mid-press after losing pointer capture without a release
- where: apps/site/demos/GestureGrammarDemo.tsx:181 (GestureGrammarDemo, pad pointer handlers)
- scenario: press on the pad (it calls `setPointerCapture`), then lose the capture without a `pointerup` or `pointercancel` reaching the pad. One way is switching apps mid-press and releasing there. `press.current` is never cleared, and if the press had become a drag, `engaged` stays true. Every later press is dropped by the `press.current` guard at line 182, so the pad stops logging presses, clicks and drags, and keeps reporting "engaged — mid-drag", until a `pointerup` arrives with the same pointer id. The pad should end the press when it loses capture, as GesturesDemo does with `onLostPointerCapture` and as the kit's `openPointerSession` does with its lost-capture and missed-release recovery.
- evidence: read
- severity: low
- fix: apps/site/demos/GestureGrammarDemo.tsx
- size: line
- cause: no lostpointercapture / missed-release handling
- confidence: likely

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

<!-- done: 1 findings, files read: 21 -->
