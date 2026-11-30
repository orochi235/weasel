# Findings: core.canvas.part1_1

## PickHud never re-picks when the scene changes under a still pointer and a still view
- where: packages/core/src/canvas/PickHud.tsx:66 (PickHud, via useHudPointer)
- scenario: pointer rests over node A; A is moved away (an undo, an animation, a keyboard nudge, another view's drag) or node B is inserted under the pointer while the view stays put. `useHudPointer`'s per-frame loop calls `update(false)`, which `samePointer` drops because client and world points are unchanged, so `pickEvery` is never run again: the HUD keeps listing A (and omits B) until the pointer moves. It should re-pick when the content changes, as it does when the view moves.
- evidence: read (useHudPointer.ts:39 suppresses the callback unless client/world/inCanvas changed; PickHud only picks inside that callback)
- severity: low
- fix: packages/core/src/canvas/PickHud.tsx, packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: change detection keyed on pointer only, not scene version
- confidence: sure

## Files read
packages/core/src/canvas/Canvas.tsx
packages/core/src/canvas/CanvasView.tsx
packages/core/src/canvas/CursorCoordsHud.tsx
packages/core/src/canvas/DrawCanvas.tsx
packages/core/src/canvas/GestureReason.module.css
packages/core/src/canvas/GestureReason.tsx
packages/core/src/canvas/ModalityHud.tsx
packages/core/src/canvas/NodeShape.ts
packages/core/src/canvas/PickHud.tsx
packages/core/src/canvas/SceneCanvas.tsx
packages/core/src/canvas/SceneViewCanvas.tsx
packages/core/src/canvas/SurfaceCanvas.tsx
packages/core/src/canvas/ViewMarker.tsx
packages/core/src/canvas/accentColor.ts
packages/core/src/canvas/adapterDerivedPath.ts
packages/core/src/canvas/adapterPickSource.ts
packages/core/src/canvas/affordanceAt.ts
packages/core/src/canvas/ambientContributions.tsx
packages/core/src/canvas/bestHitPicker.ts
packages/core/src/canvas/buildSceneLayer.ts

<!-- done: 1 findings, files read: 20 -->
