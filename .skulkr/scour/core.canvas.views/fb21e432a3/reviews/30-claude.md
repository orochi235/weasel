## PickHud shows stale ids when the scene changes under a still pointer and an unchanged view
- where: packages/core/src/canvas/PickHud.tsx:62 (PickHud, the `useHudPointer` callback)
- scenario: hold the pointer still over a node and nudge it away with the arrow keys, undo an insert, or delete the node with the keyboard. `useHudPointer` calls `onPoint` only when the client point or its world conversion changes (`samePointer` in `useHudPointer.ts:39`), so `pickEvery` never runs again and the HUD keeps listing the moved or deleted node until the pointer moves. It should list what is under the pointer now, as the HUD's doc ("listing the ids returned by `pickEvery(world)` under the cursor") promises.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/PickHud.tsx, packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: pick results are recomputed only on pointer or view change, never on a scene change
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
