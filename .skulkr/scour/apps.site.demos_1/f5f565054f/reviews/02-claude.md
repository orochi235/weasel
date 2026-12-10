## Ending the breathing pulse resets the card's effect but never repaints, so the card can stay drawn mid-pulse
- where: apps/site/demos/AnimationDemo.tsx:139 (AnimationCards, breathing effect cleanup)
- scenario: select one card, let it pulse, then click empty canvas (or Shift-click a second card). The cleanup cancels the loop and writes `scale = 1, alpha = 1` into the effects map, but the scene layer repaints only on the animator's ticks (`redrawOn`) or a scene change. With nothing else animating, no tick follows the cancel, so the card keeps the last frame's scale (up to 1.06×) and alpha (as low as 0.85) until some unrelated repaint. It should snap back to rest at once.
- evidence: read (cleanup at lines 139–143, `redrawOn` at line 58; `updateCardEffect` in animation/cardEffects.ts only mutates the map)
- severity: low
- fix: apps/site/demos/AnimationDemo.tsx
- size: line
- cause: effect mutation outside the repaint signal
- confidence: likely

## `enable audio` drops a rejected unlock as an unhandled promise rejection
- where: apps/site/demos/AudioDemo.tsx:172 (AudioDemo, enable)
- scenario: `kit.engine.unlock()` rejects (for example, the browser refuses to resume the context) → `void ….then(...)` has no rejection handler, so the page logs an unhandled rejection and the readout never updates. It should catch the rejection and still refresh `engine.state()`.
- evidence: read
- severity: low
- size: line
- cause: missing catch on fire-and-forget promise
- confidence: likely

## Files read
apps/site/demos/AddExtremesLabDemo.tsx
apps/site/demos/AlignDemo.tsx
apps/site/demos/AlignmentGuidesDemo.tsx
apps/site/demos/AnchorFieldsLabDemo.tsx
apps/site/demos/AnchorSelectLabDemo.tsx
apps/site/demos/AnimationDemo.module.css
apps/site/demos/AnimationDemo.tsx
apps/site/demos/AnimatorDemo.module.css
apps/site/demos/AnimatorDemo.tsx
apps/site/demos/AnnotationCaptureDemo.tsx
apps/site/demos/AudioDemo.tsx
apps/site/demos/AutoControlsDemo.tsx
apps/site/demos/BendAlongLabDemo.tsx
apps/site/demos/BidiDemo.module.css
apps/site/demos/BidiDemo.tsx
apps/site/demos/BooleanOpsDemo.tsx
apps/site/demos/BridgeLabDemo.tsx
apps/site/demos/CanvasViewDemo.module.css
apps/site/demos/CanvasViewDemo.tsx
apps/site/demos/ClipDemo.module.css
apps/site/demos/ClipDemo.tsx

<!-- done: 2 findings, files read: 21 -->
