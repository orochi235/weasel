## Disposing a paint override can expose a kind with the wrong shader and throw
- where: packages/renderer/src/paintKinds.ts:92 (registerPaintDrawKind)
- scenario: Register a kind using GLSL source A for program p, override that kind with source B for p, then share B by calling registerProgram with the same source. Disposing the override exposes the original kind before trying to restore A. The standalone holder keeps B alive, so holdPrograms throws, the original kind is left bound to B, and the disposer has already marked itself done. The registration lifecycle should prevent the conflict or leave the kind and shader in a consistent state on disposal.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: shader restoration checks conflicts after committing kind removal
- confidence: sure

## Disposing one shadowed registration can drop a shader still claimed by another
- where: packages/renderer/src/paintKinds.ts:94 (registerPaintDrawKind)
- scenario: Two consumers register the same exported kind entry using program p. An override uses a different program id. Disposing either original registration releases p even though the other original registration is still on the stack. An unrelated kind can now claim p with different source, and removing the override then exposes the original kind and throws while restoring its program. The remaining registration should continue to reserve its program as any separately allocated shadowed entry would.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: program releases keyed by the shared entry object instead of its registration lifetime
- confidence: sure

## Warming multiple kinds can throw synchronously when a loader changes the registry
- where: packages/renderer/src/paintKinds.ts:194 (startLoad)
- scenario: Warm two registered lazy kinds together. The first loader synchronously disposes the second loader in its setup before returning its import promise, as can happen when initialization replaces a plugin. warmPaintKinds has already collected the second id, so its map reads an absent loader and dereferences started. The call should reject its returned promise for the lost kind or use a replacement that has registered in the meantime.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKinds.ts
- size: function
- cause: pending ids are validated before earlier loader callbacks run
- confidence: sure

## Whitespace can hide a WebGPU shader’s use of raw fragment coordinates
- where: packages/renderer/src/paintedBounds.ts:101 (wgslRawFragPosition)
- scenario: A registered WGSL fragment uses `in. /* device pixel */ position.x` for a stripe pattern and has no origin correction. The shader accepts that member access, but stripping the comment leaves whitespace after the dot, so the bounds and retention checks both miss the position read. A retained surface can then restart the stripes at its tile origin. The same shader spelled with an adjacent dot and member name bypasses retention.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.ts
- size: line
- cause: member-access regex requires adjacent tokens
- confidence: sure

## Path bounds omit the implicit start of a polygon
- where: packages/renderer/src/paintedBounds.ts:181 (pathBox)
- scenario: Build a path with `new PathBuilder().lineTo(100, 100).lineTo(150, 100).close().build()` and fill it. The builder accepts the initial line and the renderer traces it from (0, 0), as covered by the implicit-start geometry tests. The polygon bounds use only stored coordinates and start at (100, 100), so a viewport covering (0, 0) through (50, 50) can cull visible portions of the triangle. Retained surfaces and group clips can also use the undersized box.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: function
- cause: coordinate hull ignores the initial pen when the first segment has no move
- confidence: sure

## Files read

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

<!-- done: 5 findings, files read: 10 -->
