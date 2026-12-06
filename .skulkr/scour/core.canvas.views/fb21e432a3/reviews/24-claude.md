## watchThemeOf fixes its watched ancestor chain at the first element it sees, so a canvas element that is replaced or reparented stops hearing theme changes
- where: packages/core/src/canvas/accentColor.ts:79 (watchThemeOf)
- scenario: `useChromeColor(internalCanvasRef, …)` in `<SceneCanvas>` hands `watchThemeOf` a getter, but `el()` is read only while `target === null`. When `target` is first found, the observer watches only `themeScopeOf(target)`, and it never looks again. Suppose the canvas element is swapped (Canvas renders a different `<SurfaceCanvas>` when `worker` toggles, a detached `inputElement` changes, or a keyed remount), or a host moves it under another themed wrapper. The observer then keeps watching the old, detached chain. A `data-wzl-theme`/`class`/inline custom-property change on the new ancestors never fires `fn`. The entered-group frame color keeps the old theme until something else repaints and rereads it. Expected: notice that `el()` has changed and watch its new scope again.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: scope captured once, getter never reread
- confidence: likely

## watchThemeOf does not hear a stylesheet added inside the shadow root the canvas sits in
- where: packages/core/src/canvas/accentColor.ts:94 (watchThemeOf)
- scenario: The attribute watch climbs through shadow hosts, so a canvas inside a shadow root is supported. But the sheet observer watches only `document.head`. A themed component that puts its token `<style>` or `<link>` inside its own shadow root (the usual place in a web component) changes `--wzl-*` without notifying, so chrome colors read through `useChromeColor` stay stale until an unrelated repaint rereads them. Expected: also observe each `ShadowRoot` in the element's scope for sheet childList and characterData changes.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: sheet observer limited to document.head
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
