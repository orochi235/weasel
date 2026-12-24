## A shader holder can prevent disposal from restoring the previous paint kind's program
- where: packages/renderer/src/paintKinds.ts:91 (registerPaintDrawKind)
- scenario: Register a kind with GLSL source A for program P, then override that kind with source B for P. An independent shader consumer registers the identical source B through registerProgram, which succeeds and shares the hold. Dispose the paint override. The kind stack reveals A, but the independent hold keeps B live and holdPrograms throws a conflict. The exposed kind now draws through the wrong program, and retrying disposal does nothing.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: kind override rollback conflicts with newly acquired shared shader ownership
- confidence: sure

## A warm-up can resolve after a synchronous registration callback replaces its loader
- where: packages/renderer/src/paintKinds.ts:223 (land)
- scenario: A host subscribes to paintDrawKindRegistry to switch implementations when a kind first becomes available. During warmPaintKinds, the subscriber installs a replacement loader as soon as the first loader registers its kind. land sees the displacement and drops the first kind but returns successfully without handing off to the replacement. The warm-up resolves with the kind absent and its replacement still cold.
- evidence: read
- severity: medium
- size: function
- cause: loader displacement during registration drops the kind without continuing warm-up
- confidence: sure

## Path bounds can cut off a large notch at an acute corner
- where: packages/renderer/src/paintedBounds.ts:181 (pathBox)
- scenario: Apply a notch with radius 80 at the (0,0) tip of a triangle whose other vertices are (100,-20) and (100,20). With no other corner cuts, both setbacks fit their edges. Corner expansion passes through the point across the cut, at x about 157, but pathBox scans the bare coordinates and reports maxX 100. The visible stroke beyond x=100 can be culled when panning or clipped by a retained surface.
- evidence: read
- severity: medium
- size: function
- cause: bounds scan unexpanded anchors while tessellation expands corner specs
- confidence: sure

## A shader that corrects only one position component is treated as safe to retain
- where: packages/renderer/src/paintedBounds.ts:94 (glslRawFragPosition), packages/renderer/src/paintedBounds.ts:101 (wgslRawFragPosition)
- scenario: Register a fragment shader that subtracts the supplied origin from the horizontal fragment coordinate but still uses the raw vertical coordinate for a stripe pattern. The source contains both the position and origin names, so the raw-position check accepts it. Inside a retained group offset vertically from the canvas origin, the stripe phase changes when it is rasterized into the cropped surface.
- evidence: read
- severity: low
- size: design
- cause: any origin reference is taken as proof that every position use is corrected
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

<!-- done: 4 findings, files read: 10 -->
