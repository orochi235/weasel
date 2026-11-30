## The `toPose` shim built with `Object.create(adapter)` breaks an adapter class that uses `#private` fields
- where: packages/core/src/canvas/buildSceneLayer.ts:259 (buildSceneLayer, `draw`)
- scenario: Take an adapter written as a class whose methods read `#private` fields, such as `getChildren() { return this.#tree.get(...) }`, and pair it with a slot `toPose`. `<SceneCanvas>` always passes a `toPose`. The shim's methods are then called with `this` set to the `Object.create(a)` object. That object has none of the class's private slots, so the first `this.#x` read throws `TypeError: Cannot read private member` and nothing paints. Without `toPose` the same adapter paints fine. The comment says prototype methods "stay reachable", which holds only for adapters whose state is public or lives on the prototype. The fix is to bind the forwarded methods to `a`, or build a forwarding object.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: prototype-delegating shim changes `this`
- confidence: likely

## `watchThemeOf` keeps watching the first element it found after the ref moves to a new element
- where: packages/core/src/canvas/accentColor.ts:76 (watchThemeOf)
- scenario: `watchThemeOf` reads `el()` once at subscribe time, or at the first mutation while nothing is mounted. From then on it observes only that element's ancestor chain. `useChromeColor(...).changed` hands it `() => ref.current`. If the canvas element is replaced while the subscription lives, the observer still watches the old, detached element's scope. That happens when `worker` toggles and `CanvasSurface` swaps between a bare `SurfaceCanvas` and a `WorkerCanvasStack`, or when the canvas is reparented. A theme class or `data-wzl-*` change on the new element, or on a new ancestor of it, is then never heard, and the entered-group frame color stays stale until something else rereads it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target captured once, never re-resolved
- confidence: likely

## With `atPointer`, the reason tag stays hidden until the pointer moves
- where: packages/core/src/canvas/GestureReason.tsx:58 (GestureReason)
- scenario: Take a canvas with its own `clientToWorld` (so `atPointer` is true). Fresh page, no pointermove yet. A gesture publishes a `reason` overlay, for example from a press, or from a drag started by a touch whose first event is pointerdown. `pointerRef.current` is still null, so `toClient` returns null and the reason is skipped. The tag is missing until a pointermove arrives, and after a pointer leaves and comes back it starts at the stale last point. Fix: also listen to `pointerdown` in capture.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/GestureReason.tsx
- size: line
- cause: pointer tracked from pointermove only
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

<!-- done: 3 findings, files read: 20 -->
