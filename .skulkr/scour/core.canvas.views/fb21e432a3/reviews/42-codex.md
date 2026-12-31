# Defensive code review · `core.canvas.part1_1`

**Frozen SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Consistency across retries and ordinary state transitions. All 21 listed files matched the commit.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 3 | 3 |

## CANVAS-P1-001 · A parent rotation moves the hit target away from the painted path

**Severity** Medium  
**Location** `packages/core/src/canvas/adapterPickSource.ts:117`

**Behavior.** With a bare composing adapter, rotating a group can make a derived edge inside it unselectable at its visible position. Picking can instead hit the edge at a displaced position.

**Evidence.** The adapter resolves the derived path from its dependencies’ world poses, then gives the pick walk that path at the node’s fully composed pose. The silhouette lookup applies that pose’s frame to the path. The renderer compensates for the inherited frame before applying it, because the dependencies’ world poses already account for the group’s rotation. The picker applies the inherited rotation again. See `packages/core/src/canvas/adapterDerivedPath.ts:34`, `packages/core/src/canvas/NodeShape.ts:134`, and `packages/core/src/canvas/buildSceneLayer.ts:131`.

## CANVAS-P1-002 · Replacing or removing `helpersRef` leaves the old ref populated

**Severity** Low  
**Location** `packages/core/src/canvas/Canvas.tsx:199`

**Behavior.** A consumer that replaces or removes its canvas helpers ref can still read pre-change helpers from the retired ref, including after the canvas unmounts.

**Evidence.** The insertion effect stores the new commit’s values in `lastRef` before the previous layout effect’s cleanup runs. That cleanup checks the old ref against the new helpers object, so its equality check fails. The old ref still points to the previous helpers object. Subsequent cleanup is tied to the replacement ref. See `packages/core/src/canvas/Canvas.tsx:115` and `packages/core/src/canvas/Canvas.tsx:204`.

## CANVAS-P1-003 · Canvas callback refs lose their React 19 cleanup

**Severity** Low  
**Location** `packages/core/src/canvas/SceneViewCanvas.tsx:142`

**Behavior.** A consumer that registers a listener in `canvasRef` and returns its removal function can retain the listener when the ref changes. Reattaching a ref to the same canvas can then leave multiple handlers active.

**Evidence.** `SceneViewCanvas` and `DrawCanvas` forward the consumer callback through `assignRef`, which invokes it and discards its return value. `SurfaceCanvas` does the same for its forwarded ref. React receives a wrapper that returns `void`, so it cannot run the consumer’s returned cleanup. See `packages/core/src/canvas/DrawCanvas.tsx:70`, `packages/core/src/canvas/SurfaceCanvas.tsx:47`, and `packages/react/src/assignRef.ts:10`.

## Files read

- `packages/core/src/canvas/PickHud.tsx`
- `packages/core/src/canvas/SceneViewCanvas.tsx`
- `packages/core/src/canvas/SurfaceCanvas.tsx`
- `packages/core/src/canvas/adapterWorldPose.ts`
- `packages/core/src/canvas/NodeShape.ts`
- `packages/core/src/canvas/CursorCoordsHud.tsx`
- `packages/core/src/canvas/adapterDerivedPath.ts`
- `packages/core/src/canvas/adapterPickSource.ts`
- `packages/core/src/canvas/affordanceAt.ts`
- `packages/core/src/canvas/ModalityHud.tsx`
- `packages/core/src/canvas/SceneCanvas.tsx`
- `packages/core/src/canvas/ambientContributions.tsx`
- `packages/core/src/canvas/CanvasView.tsx`
- `packages/core/src/canvas/GestureReason.module.css`
- `packages/core/src/canvas/ViewMarker.tsx`
- `packages/core/src/canvas/DrawCanvas.tsx`
- `packages/core/src/canvas/buildSceneLayer.ts`
- `packages/core/src/canvas/GestureReason.tsx`
- `packages/core/src/canvas/bestHitPicker.ts`
- `packages/core/src/canvas/accentColor.ts`
- `packages/core/src/canvas/Canvas.tsx`

<!-- done: 3 findings, files read: 21 -->
