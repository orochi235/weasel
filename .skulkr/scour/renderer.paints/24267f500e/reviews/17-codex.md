## A fully transparent patch can erase another patch's boundary sample
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake an opaque red rectangular patch followed by an adjacent fully transparent patch, with their shared vertical edge through a texel center. The first patch selects a side containing red. The second patch covers the opposite sides and leaves their colors unchanged under source-over, but switches the displayed side to one of those transparent sides. The edge sample turns transparent even though the second patch contributed zero alpha.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: displayed side changes independently of source-over contribution
- confidence: sure

## The public mesh patch type accepts control nets that surface evaluation cannot read
- where: packages/renderer/src/meshPaint/surface.ts:31 (MeshPatch)
- scenario: A caller building a patch from four rectangle corners can pass those four points and four colors directly to the exported evalPatch. The patch type accepts the four points, then evalCoons reads absent boundary controls and throws in bezier. The declared patch type should enforce the documented 12- or 16-point net, with incomplete drafts represented separately.
- evidence: read
- severity: low
- fix: mesh patch producers that construct variable-length arrays
- size: design
- cause: unbounded array type for a fixed-length control net
- confidence: sure

## Disposing a paint override can throw and leave the restored kind using the override's shader
- where: packages/renderer/src/paintKinds.ts:102 (registerPaintDrawKind)
- scenario: Register kind K declaring program P with GLSL source A, override K with source B under the same P, then independently call registerProgram for P with the identical source B. That call shares the current program holding. Dispose the override. K's original registration becomes live, but releasing the override's program leaves the independent B holder in place. Restoring A then throws ExtensionConflictError, and K's original bind still resolves P to B. A registration sequence that would prevent restoring a live kind's shader should fail before changing the live kind.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: program ownership tracks the current source without reserving displaced sources
- confidence: sure

## A paint bound through a separately registered shader loses its fragment coordinates in offscreen draws
- where: packages/renderer/src/paintedBounds.ts:159 (paintReadsRawPosition)
- scenario: Register a GLSL shader that uses gl_FragCoord.x for repeated stripes and register a paint kind whose bind returns that shader id without declaring programs. Paint atlas text offset from the canvas origin with it. bindPaintKind resolves and draws the shader, but paintReadsRawPosition returns false and scratch rendering moves the fragment coordinate origin to the text's local scratch viewport. The stripes acquire a different phase from the same paint on an ordinary path at that screen position. Group bounds checks also miss the shader dependency.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKindTypes.ts, packages/renderer/src/draw/scratchPass.ts
- size: design
- cause: raw-position classification only inspects inline program declarations
- confidence: sure

## Files read

packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts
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

<!-- done: 4 findings, files read: 14 -->
