# Findings: apps.site.demos.part2_2

## GesturesDemo leaves a canceled rect, radial or threshold drag drawn and its readout live
- where: apps/site/demos/GesturesDemo.tsx:238 (useDragRect / useDragRadial options), apps/site/demos/GesturesDemo.tsx:302 (startThresholdDrag options)
- scenario: in `drag-rect` or `radial` mode, a pointercancel (touch scroll takeover, pen leaving range) runs `rect.cancel()` / `radial.cancel()`. Neither hook is given an `onCancel`, so `rectO`/`radialO` keep the last marquee or spoke and the canvas goes on showing it. Only `onEnd` clears them. In `threshold` mode, pressing Escape mid-drag, a pointercancel or a window blur ends the session through `onCancel` (thresholdDrag.ts:27). The demo passes none, so the line stays drawn and the readout still says "engaged ✓ · moved Npx". Expected: a canceled gesture clears its overlay the way `onEnd` does (and the threshold readout says it was canceled).
- evidence: read (useDragGesture.cancel calls only `opts.onCancel`; startThresholdDrag routes Escape/cancel/blur to `opts.onCancel`)
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx
- size: line
- cause: onCancel not wired
- confidence: sure

## GesturesDemo's drag readout prints raw fractional client coordinates
- where: apps/site/demos/GesturesDemo.tsx:228 (useDragGesture onMove)
- scenario: Chrome reports fractional `clientX`/`clientY` under page zoom or a fractional devicePixelRatio. The readout then shows `client (412.3333435058594, 87.66667175292969)`. The string's length changes from move to move, and the other figures on that line go through `fmt`. Expected: client coords pass through `fmt` like world and Δ.
- evidence: read
- severity: low
- size: line
- cause: missing fmt on client coords
- confidence: likely

## HistoryDemo can mint a chip with hue 360, past the slider's max of 359
- where: apps/site/demos/HistoryDemo.tsx:62 (create → mint)
- scenario: `mint` rounds after the modulo: `Math.round(hue % 360)`. With the last chip at hue 222, Add computes 359.5, which rounds to 360. The 48th Add from the initial board reaches that hue too. The readout then shows 360, while the `InlineRange` (max 359) clamps its thumb to 359. The first slider input records a `recolorOp` from 360. Expected: hues in 0..359 (`Math.round(hue) % 360`).
- evidence: read (traced the golden-angle sequence from 300: …, 222 → 359.5)
- severity: low
- size: line
- cause: round after modulo
- confidence: sure

## Files read
apps/site/demos/GeomDemo.tsx
apps/site/demos/GestureGrammarDemo.module.css
apps/site/demos/GestureGrammarDemo.tsx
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

<!-- done: 3 findings, files read: 19 -->
