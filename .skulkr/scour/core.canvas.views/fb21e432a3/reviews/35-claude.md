## `toPose` shim over a class adapter calls its methods with a `this` that lacks the class's `#private` fields
- where: packages/core/src/canvas/buildSceneLayer.ts:249 (buildSceneLayer, `hierarchicalAdapter`)
- scenario: a consumer adapter written as a class with ES private fields (`#nodes`, read by `getNode`/`getChildren`/`getLayers`), plus `cfg.toPose`. `Object.create(a)` builds the shim, and `buildSceneTree` calls `hierarchicalAdapter.getLayers()` / `getChildren()` / `getNode()` with `this` set to the shim. A private-field read on an object without the brand throws `TypeError: Cannot read private member`, so the scene layer throws on every draw. The comment says the shim is there "so a class's prototype methods stay reachable", and the only test (`buildSceneLayer.adapters.test.ts:16`) uses TS `private`, a plain property that the prototype chain still reaches. Expected: the shim's forwarded methods run with `this === a`, e.g. a wrapper whose methods are bound to `a` and whose `getPose` is overridden.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: prototype delegation instead of bound forwarding
- confidence: likely

## A derived node's dependency under a frame is read at its local pose when the adapter has neither `getParent` nor a `parent` field
- where: packages/core/src/canvas/buildSceneLayer.ts:190 (toPoseReads, `frames.getParent`)
- scenario: a bare `HierarchicalAdapter` with `composePose`, nodes that don't carry `parent` (the interface asks for neither `getParent` nor `parent`; `buildSceneTree` walks top-down and needs neither), and either a `toPose` or no `getWorldPose`. `composeWorldPose` gets `null` for every parent, so an edge depending on a child of a frame at (50, 0) derives its path from (0, 0). The walk paints that child at (50, 0). Expected: the dependency is read where the walk draws it, or the requirement is stated on the adapter type.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts, packages/core/src/canvas/buildSceneTree.ts
- size: function
- cause: parent chain inferred from an optional field
- confidence: likely

## `adapterPickSource` copies a node with an object spread, which drops the prototype's getters (`layer`, `hidden`, `locked`, `kind`)
- where: packages/core/src/canvas/adapterPickSource.ts:47 (nodeOf)
- scenario: an adapter whose `getNode` returns class instances, or objects with accessor properties on a prototype. `{ ...raw, id, pose }` copies only own enumerable properties. So `hidesSubtree(node)` and `node.locked` read `undefined`, and a hidden or locked node gets picked. `layerIsPainted(node.layer)` gets `undefined`, and the candidate's `kind` is missing too. Painting reads the same node through `adapter.getNode` and keeps those properties, so picking and painting disagree on the same node. Expected: the candidate keeps the adapter's node fields, for example by reading `hidden`/`locked`/`layer` off `raw` or by wrapping `raw` instead of spreading it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: function
- cause: object spread of an adapter-owned node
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
