## A malformed second WGSL program leaves the first program registered
- where: packages/renderer/src/paintKinds.ts:29 (holdPrograms)
- scenario: Register a kind with two new program ids. The first has valid source and the second supplies WGSL with a whole module and a separate vertex function, which the documented API rejects. The preflight never assembles the second program because its id is unused. The registration loop inserts the first program, then assembly of the second throws. The outer catch drops the kind, but its first program remains registered without a disposer and can block a corrected registration using that id.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: WGSL assembly can throw after registry mutation
- confidence: sure

## A hidden fallback can become active without its shader programs
- where: packages/renderer/src/paintKinds.ts:102 (registerPaintDrawKind)
- scenario: Register an override whose program is named A, then add a fallback for the same kind whose program is named B. Another kind can already own B with different source because inserting the hidden fallback skips program validation. Disposing the override releases it and A before restoring the fallback's programs. That throws on B and leaves the fallback live, where its binding can select the other kind's B.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallback activation mutates the registry before checking program ownership
- confidence: sure

## Warming a paint kind succeeds when its loader rejects without a reason
- where: packages/renderer/src/paintKinds.ts:282 (waitForKinds)
- scenario: A loader wrapping an asynchronous resource API propagates a rejection without a reason, as permitted by Promise.reject(). The rejection handler calls finish(undefined), which resolves warmPaintKinds even though the kind never registered and its first draw is blank.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undefined is used as both a rejection reason and the success sentinel
- confidence: sure

## WGSL mesh gradients make a retained group redraw on every frame
- where: packages/renderer/src/paintedBounds.ts:150 (wgslRawFragPosition)
- scenario: Put a mesh-gradient path in a retained group. The mesh WGSL declares its fragment varying with a position member but samples only v_world. The whole-module check treats the declaration as a raw read, so drawRetainedGroup declines the surface on every frame, even for an unchanged group and even on WebGL because this check consults both languages. Function-form WGSL paints have the same problem after paintKinds wraps them in a module whose entry point takes PaintVaryings.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts, packages/renderer/src/paintKinds.ts
- size: design
- cause: a fragment position declaration is treated as an actual read
- confidence: sure

## A WGSL alias hides raw fragment coordinates from the retained-surface check
- where: packages/renderer/src/paintedBounds.ts:150 (wgslRawFragPosition)
- scenario: Register a whole WGSL shader module with a FragmentInput struct that contains a builtin position and an alias In = FragmentInput. Declare the fragment entry point with input: In and use input.position.x for stripes. The whole-module detector looks for a struct literally named In and reports no position input. Retention then draws into an offset buffer, shifting the stripes from where the same command paints directly.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: entry-point position detection does not resolve WGSL type aliases
- confidence: sure

## Rounded corners can cull markers drawn at the original vertices
- where: packages/renderer/src/paintedBounds.ts:281 (pathBox)
- scenario: Give a long open chevron a large round cut at its tip and a small mid marker. Pan until only the original tip is visible. pathBox measures the rounded control hull and adds the head's reach to that hull, but drawCommandHeads places the mid marker at the original tip. When the cut exceeds that padding the culler drops the visible marker. Retained surfaces can also crop it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker padding is applied to the rounded hull instead of the authored anchors
- confidence: sure

## A registered paint's vertex shader can draw beyond its reported path bounds
- where: packages/renderer/src/paintedBounds.ts:271 (paintedBox)
- scenario: Register a paint with the supported custom vertex hook that shifts clip-space x by a fixed offset. Apply it to a rectangle just outside the viewport whose shifted geometry is visible. The regular draw sends the mesh through that vertex stage, but culling uses only the unshifted path hull and drops it. A retained group can also reserve a surface that clips the moved pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cullDrawCommands.ts, packages/renderer/src/retain/tileCull.ts
- size: design
- cause: path bounds assume registered vertex stages preserve geometry
- confidence: sure

## Repeated paint-kind warmups accumulate watchers on a stalled load
- where: packages/renderer/src/paintKinds.ts:303 (waitForKinds)
- scenario: Leave a lazy paint kind's load pending while the paint picker repeatedly calls listPaintKinds in packages/paint-kinds/src/paintKinds.ts. Each call starts a separate warmup on the shared promise, adding registry subscriptions and promise callbacks. The count grows with lookups even though all callers await the same load. A wait completed by a direct registration unsubscribes from the registries but still leaves its callbacks attached to the stalled promise.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-call watchers attach to a shared promise without deduplication or detachment
- confidence: sure

## Files read

packages/renderer/src/paintKindTypes.ts
packages/renderer/src/paintKinds.ts
packages/renderer/src/paintResources.ts
packages/renderer/src/paintScratch.ts
packages/renderer/src/paintToLocalUnits.ts
packages/renderer/src/paintedBounds.ts
packages/renderer/src/patterns-builtin.ts
packages/renderer/src/patterns/commandPaint.ts
packages/renderer/src/patterns/imagePatternId.ts
packages/renderer/src/patterns/index.ts
packages/renderer/src/patterns/patterns-builtin.ts

<!-- done: 8 findings, files read: 11 -->
