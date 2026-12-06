# Findings: core.canvas.part1_1

## watchThemeOf stays bound to the first element it found, so a remounted or moved canvas loses theme updates
- where: packages/core/src/canvas/accentColor.ts:90 (watchThemeOf), :103 (useChromeColor)
- scenario: `useChromeColor(ref, …).changed(fn)` reads `ref.current` once, when it is called (or at the first attribute change while it is null), then observes only that element's ancestor chain. If the canvas element is replaced (a `key` change, a conditional remount under another themed wrapper, a move into a different shadow root), `ref.current` now points at a new element with different ancestors. A `data-wzl-theme`/class change on the new ancestors fires nothing, so chrome painted with `read()` (the entered-group frame color) keeps the old color until something else repaints it. The old element's ancestors also stay observed until the watcher stops. Expected: the watcher re-scopes when the element it reads changes.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/accentColor.ts
- size: function
- cause: target captured once, never re-read once non-null
- confidence: likely

## The "provided entries, less those `own` overrides, then `own`" merge is written out twice
- where: packages/core/src/canvas/ambientContributions.tsx:41 (useWithProvidedAmbient), :54 (withOverrides)
- scenario: `useWithProvidedAmbient` copies `withOverrides` line for line instead of calling it. A change to how a same-id entry replaces a provided one (for example, deduping within `own`) made in one place leaves nested providers and the canvas's own `ambient` answering it differently.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/ambientContributions.tsx
- size: line
- cause: duplicated decision
- confidence: sure

## DrawCanvas defines its own IDENTITY_VIEW beside the exported one
- where: packages/core/src/canvas/DrawCanvas.tsx:60
- scenario: `viewRegistry.tsx:291` exports `IDENTITY_VIEW`, and `core/layers/render.ts:19` keeps a third private copy. These are three definitions of one value, so if the `View` shape changes (a rotation field, say), the copies can drift apart.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/DrawCanvas.tsx, packages/core/src/core/layers/render.ts
- size: line
- cause: duplicated constant
- confidence: sure

## PickHud's id list goes stale when the scene changes under a still pointer
- where: packages/core/src/canvas/PickHud.tsx:63 (PickHud → useHudPointer callback)
- scenario: `useHudPointer` (useHudPointer.ts:39) calls back on a frame only when the pointer's client or world point changed. If the pointer and view stay put while a node moves under the cursor or away from it (an arrow-key nudge, an undo, an animation, a remote edit), `pickEvery` is never asked again, so the HUD keeps listing ids that are no longer there, or misses new ones, until the mouse moves. Expected: a debugging HUD whose job is "what is under the cursor" re-picks when the scene version changes.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/PickHud.tsx, packages/core/src/canvas/useHudPointer.ts
- size: function
- cause: refresh keyed on pointer/view only, not scene
- confidence: likely

## adapterPickSource spreads adapter nodes into plain objects, dropping prototype getters
- where: packages/core/src/canvas/adapterPickSource.ts:47 (nodeOf)
- scenario: For an adapter whose `getNode` returns class instances with accessors or prototype fields (`get kind()`, `get hidden()`, `locked` on the prototype), `{ ...raw, id, pose }` copies only own enumerable properties. The candidate then lacks `kind`/`data`/`hidden`/`locked`/`consumesChildren`, so `hidesSubtree`, the lock check and kind-based painter matching all read `undefined`. As a result a hidden node is picked, a locked one is grabbable, and consumed children get walked. `buildSceneLayer.ts:225` explicitly keeps class adapters' prototypes reachable on the paint side, so paint and pick disagree for the same adapter.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: line
- cause: object spread over a possibly class-valued node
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

<!-- done: 5 findings, files read: 20 -->
