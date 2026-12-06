## PickHud's id list goes stale when the scene changes under a still pointer
- where: packages/core/src/canvas/PickHud.tsx:63 (PickHud, via useHudPointer)
- scenario: pointer rests over node A; an undo, a drag by another input, an animation or a delete moves A away (view unchanged). `useHudPointer` calls `onPoint` only when the client point or its world conversion changes (`samePointer` in useHudPointer.ts:39), so `pickEvery` is never asked again and the HUD keeps listing A (and bolding it as best) until the pointer moves. It should re-pick on a scene change, as it does on a view change.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/PickHud.tsx, packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: re-pick keyed on pointer/world point only, not scene version
- confidence: sure

## watchThemeOf keeps watching the first element it found after the ref moves to another
- where: packages/core/src/canvas/accentColor.ts:75 (watchThemeOf)
- scenario: `useChromeColor(ref, …).changed(fn)` subscribes while the ref holds canvas element E1; the canvas element is then replaced (e.g. `<Canvas>` switching between `SurfaceCanvas` and `WorkerCanvasStack` when `worker` toggles, which mounts a new `<canvas>`). `target` was fixed at E1 and its ancestry, so a class/`data-wzl-*`/inline custom-property change on the new element (or on a new ancestor if it mounts elsewhere) is never heard and the frame color stays stale. It should re-read `el()` (or re-scope) when the element changes.
- evidence: read
- severity: low
- size: function
- cause: target element captured once, never re-resolved
- confidence: likely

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

<!-- done: 2 findings, files read: 20 -->
