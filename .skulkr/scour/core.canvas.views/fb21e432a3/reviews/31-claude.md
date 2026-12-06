## anchorStateFrom passes the dep's empty-string "not editing" id through as an edited id, so selected paths offer no anchor hits
- where: packages/core/src/canvas/affordanceAt.ts:104 (anchorStateFrom)
- scenario: `EditAnchorsDep.editingId` is `''` when no path is in edit mode (`deps/editAnchors.ts:86-93`, `editAnchorsDep.ts:23-25`). `anchorStateFrom` writes `editingId: dep.editingId ?? null`, and `??` keeps `''`. `createPathAnchorAffordances` treats only `null` as "nothing edited" (`pathAnchors.ts:119-125`, `144`, `176`, `207`). With `''`, its anchors affordance skips every selected polygon (`id !== ''`), and `withEdited` appends the id `''` to the selection, so `getEditablePath('')` / `getOutlinePath('')` get called. So selecting a polygon with no path open yields no anchor regions from the canvas's hit-test, while `pathAnchors.test.ts:16` ("offers a selected path's anchors", `editingId: null`) says it should. The same question ("is a path being edited?") gets two answers: `''` in the dep and in `SceneCanvas` (`getEditingId() !== ''`), `null` in `AnchorState`.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: line
- cause: `??` does not map the empty-string sentinel to null
- confidence: likely

## watchThemeOf keeps watching the first element it found, so it goes deaf after the canvas element is replaced
- where: packages/core/src/canvas/accentColor.ts:76 (watchThemeOf)
- scenario: `target` is resolved once, either at the call or at the first mutation after mount. After that, only `themeScopeOf(target)` is observed and `el()` is never read again. If the element behind `ref` is replaced while the subscription lives (the canvas remounts its `<canvas>`, for example on switching to or from worker mode or a detached input), the observer stays on the old, detached element and its old ancestors. A theme or class change on the new element's ancestors then never calls `fn`, and the chrome color (`useChromeColor` → entered-group frame color) stays stale until something resubscribes.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target element cached at subscribe time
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
