## The node-factory insert options accept a world that makes construction throw
- where: packages/kernel3d/src/insert.ts:78 (InsertOptions)
- scenario: Reuse a typed viewport-only world from a mint-backed insert and switch to the built-in node factory. The new options still typecheck, but createInsert3dDep throws before any gesture because nodeMinter requires scene. The node variant should require a scene at the call site.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/insert.ts
- size: design
- cause: optional scene shared by both variants
- confidence: sure

## The camera dep drops pending writes when a viewport reconstructs its camera
- where: packages/kernel3d/src/createCameraDep.ts:40 (createCameraDep)
- scenario: A camera host returns viewport snapshots with a fresh camera object from its current state on every read. Its set callback queues the new camera for the next render. Two wheel samples before that render each start from the old camera because the snapshot fails the reference comparison, so only one sample's dolly takes effect. Both should accumulate.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/createCameraDep.ts
- size: function
- cause: camera identity used as a render revision
- confidence: sure

## Losing the viewport immediately after the first move update drops the drag's fallback
- where: packages/kernel3d/src/deps.ts:53 (createCastableViewportReader)
- scenario: The first valid move frame calculates its translated pose before installing the first override. If the pane collapses before the next frame, the stored viewport has an empty held list, so translate returns the original input pose instead of continuing through the last camera. The fallback should work after the first valid update, including when that update created the overrides.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/deps.ts
- size: design
- cause: override snapshot predates the first preview
- confidence: sure

## A replacement preview on the same node can reuse the previous gesture's camera
- where: packages/kernel3d/src/deps.ts:57 (createCastableViewportReader)
- scenario: Move a node until a valid frame records its active override, then end the move and clear that preview. Another gesture can install a new override on the same node before the descriptor is called again, as when switching from a move to another previewing operation. If the viewport has since become uncastable, the new override satisfies the old ID check and the descriptor projects through the previous gesture's camera. The fallback should expire when the original preview ends.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/deps.ts
- size: design
- cause: node IDs used as preview identities
- confidence: sure

## An opaque line can dirty the scratch stencil bit before a translucent line
- where: packages/kernel3d/src/lines/cover.ts:97 (drawLineSpans)
- scenario: Begin with bit 0 clear. A host uses stencil INCR on depth pass for per-pixel coverage counting and enables writes to that bit. In one draw submit an opaque line followed by a spatially separate translucent line. The opaque draw executes the host's stencil operation and leaves bit 0 set under the opaque line. The translucent draw only clears samples it covers, so the pass returns with the scratch bit set despite its clear-on-return contract.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/cover.ts, packages/kernel3d/src/lines/pass.ts
- size: design
- cause: opaque draws retain host writes to the reserved bit
- confidence: sure

## Files read

packages/kernel3d/src/composePose3.ts
packages/kernel3d/src/createCameraDep.ts
packages/kernel3d/src/deps.ts
packages/kernel3d/src/ground.ts
packages/kernel3d/src/icons.gen.ts
packages/kernel3d/src/icons.table.ts
packages/kernel3d/src/index.ts
packages/kernel3d/src/insert.ts
packages/kernel3d/src/kitSettings.ts
packages/kernel3d/src/lines/cover.ts
packages/kernel3d/src/lines/head.ts

<!-- done: 5 findings, files read: 11 -->
