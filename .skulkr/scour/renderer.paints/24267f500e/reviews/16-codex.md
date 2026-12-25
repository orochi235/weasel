## A mesh seam takes its color and opacity from patch order
- where: packages/renderer/src/meshPaint/patchRaster.ts:50 (SplitTexels.paint)
- scenario: Bake a rectangular red patch and a blue patch sharing a straight edge through a column of texel centers. Each patch populates different sides of the same split texels, but the stored pixel takes just the side painted by the last patch. Reversing the order of patches with disjoint interiors moves the visible color transition, and a translucent neighbor can replace the opaque seam sample outright. The sample should account for both sides of the edge.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: split texel resolves to the last covered side
- confidence: sure

## Disposing a paint override can expose a kind whose shader cannot be restored
- where: packages/renderer/src/paintKinds.ts:102 (registerPaintDrawKind)
- scenario: Register a kind with program P using source A, override that kind with source B for P, then independently call registerProgram with P and source B. The same-source standalone registration succeeds. Disposing the override exposes the original kind and then throws when holdPrograms tries to replace the independently held B. The original kind now binds P and gets B, despite its disposer contract promising to restore the displaced program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: standalone holds can pin a temporary override source
- confidence: sure

## Warming a paint kind keeps waiting after an eager registration makes it ready
- where: packages/renderer/src/paintKinds.ts:267 (waitForKind)
- scenario: Start warming a kind whose lazy import remains pending, then register its draw half directly, for example when switching to an eager implementation during initialization. The default readiness check now answers true and drawing can proceed, but the ongoing warm call only races load settlement against loader replacement. It waits for the import even though the documented readiness condition has been met.
- evidence: read
- severity: medium
- size: function
- cause: warm wait observes loader changes only
- confidence: sure

## A rejected multi-kind warm leaves its other readiness listeners subscribed
- where: packages/renderer/src/paintKinds.ts:305 (warmPaintKinds)
- scenario: Warm two lazy kinds together. One rejects promptly while the other's import stays pending. The caller receives the rejection, but the second wait keeps its registry subscription until the import settles or its loader changes. Repeated warm attempts against the same failed and pending pair accumulate listeners for requests that have already rejected.
- evidence: read
- severity: low
- size: design
- cause: Promise.all rejection leaves sibling waits running
- confidence: sure

## Fragment-origin checks miss paint programs registered separately
- where: packages/renderer/src/paintedBounds.ts:157 (paintReadsRawPosition)
- scenario: Register a paint kind whose bind returns the id of a separately registered GLSL program that stripes from raw gl_FragCoord.x. Paint a text run with it well to the right of the canvas origin. The program is valid and the binder finds it, but the origin check sees no programs on the kind. The text scratch pass lays the run at x=0 and the stripes restart there. Retained paths using the same paint can also draw from the wrong origin because the retained check calls the same helper.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/scratchPass.ts, packages/renderer/src/draw/paintBind.ts
- size: design
- cause: classification uses declared programs instead of programs selected for drawing
- confidence: sure

## Registered bound paints can be normalized twice
- where: packages/renderer/src/paintToLocalUnits.ts:59 (paintToBoundsUnits)
- scenario: Pass an already bounds-relative registered paint to paintToBoundsUnits. The existing test-wash converter in packages/core/src/core/paint/paintKinds.test.ts maps a bounds origin of (0.5, 0.5) against a box at (10, 20) sized 200 by 40 into negative fractions. The function's documented already-bounds passthrough runs only for built-ins.
- evidence: read
- severity: medium
- size: line
- cause: bounds guard runs after custom dispatch
- confidence: sure

## Orthogonal text regions inflate the scratch texture to the product of both maxima
- where: packages/renderer/src/paintScratch.ts:36 (PaintScratch.acquire)
- scenario: On a 4096-square output, render one long horizontal run with a registered paint spanning 4096 by 64 pixels, then a tall narrow text block spanning 64 by 4096. The second acquisition keeps the first width and adds the second height, retaining a 64 MiB RGBA color target for the renderer's lifetime even though either region alone needs only 1 MiB. The same pattern on an 8192-square output retains 256 MiB and can fail GPU allocation.
- evidence: read
- severity: medium
- size: function
- cause: independent historical dimension maxima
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

<!-- done: 7 findings, files read: 14 -->
