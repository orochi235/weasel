## The `toPose` adapter shim breaks class adapters that use private fields
- where: packages/core/src/canvas/buildSceneLayer.ts:255 (buildSceneLayer, `hierarchicalAdapter`)
- scenario: A consumer passes a class-based `HierarchicalAdapter` whose methods read `#private` fields (for example `getChildren() { return this.#tree.get(id) }`), plus a `cfg.toPose`. The shim is `Object.create(a)`, so `buildSceneTree` calls `shim.getChildren(...)` with `this` set to the shim. The shim has no private brand, so the first such read throws `TypeError: Cannot read private member`. The draw throws every frame, where it should paint the tree. Writes through `this` (for example a lazily filled cache field) also land on the shim, which is rebuilt every draw, so the cache never fills. Binding the inherited methods to `a`, or wrapping only `getPose` and forwarding the rest with `.call(a, …)`, keeps the prototype methods reachable without changing what `this` is.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts
- size: line
- cause: prototype-chained shim changes `this`
- confidence: likely

## The adapter pick source drops a node's prototype and getter fields
- where: packages/core/src/canvas/adapterPickSource.ts:47 (adapterPickSource, `nodeOf`)
- scenario: An adapter's `getNode` returns class instances, or objects whose `hidden`, `locked`, `kind`, `consumesChildren` or `data` are accessors on a prototype. `{ ...raw, id, pose }` copies only own enumerable properties, so the candidate has none of those fields. `hidesSubtree(node)` and `node.locked === true` then read `undefined`: a hidden subtree gets picked, a locked node is not locked, and `consumesChildren` children are walked. The painter path reads the same nodes through `adapter.getNode` directly and does see those fields, so a node can be skipped when painting and still be picked. The candidate should keep `raw` as its prototype (`Object.assign(Object.create(raw), { id, pose })`), or the gate fields should be read off `raw` itself.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterPickSource.ts
- size: line
- cause: object spread drops prototype and accessors
- confidence: likely

## The painter memo is keyed on `data` alone, so a node that changes `kind` but keeps its `data` keeps the old painter
- where: packages/core/src/canvas/NodeShape.ts:107 (findNodeShape)
- scenario: A painter's `matches` tests `node.kind` (the normal way to claim a kind of node). An op changes a node's `kind` but keeps its `data` object. The slot key captures only whether the pose is rect-shaped and whether the node derives a path, and `nodeMemo` keys on the `data` reference, so `findNodeShape` keeps returning the painter matched for the old kind. Painting, silhouette, ink and picking all go on using the wrong painter until `data` is replaced or a painter registers. The key should also carry `node.kind`, or the memo should key on the node.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/NodeShape.ts
- size: line
- cause: memo key omits fields `matches` reads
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
