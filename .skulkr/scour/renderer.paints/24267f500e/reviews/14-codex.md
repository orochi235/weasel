## Tensor patch documentation leaves the interior axes reversed for callers using u and v
- where: packages/renderer/src/meshPaint/surface.ts:23 (MeshPatch)
- scenario: An author builds a tensor patch using the documented corner walk and reads the interior pairs as (u,v), the ordering that tensorNet documents for its control net. Putting a pull at (1,2) in points[13] applies it at (2,1) in the evaluated surface. The PDF order used by surface.test.ts is correct for PDF's [v][u] indexing, so the public point-list description needs to name the axes explicitly.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/surface.ts
- size: line
- cause: undocumented PDF axis order
- confidence: sure

## A shared mesh edge takes the last patch's color
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake two touching opaque rectangular patches with different colors using size 33, as in the adjacent-patch setup in bake.test.ts. The center column carries the two colors on disjoint sides, but publishing the side selected by the last patch makes the entire center column that patch's color. Reordering the non-overlapping rectangles shifts the interpolated seam by one texel. With a transparent patch on one side, the same selection can instead erase the opaque side of the seam.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: function
- cause: split texels publish a single side
- confidence: sure

## A narrow mesh patch between bake sample centers disappears entirely
- where: packages/renderer/src/meshPaint/patchRaster.ts:141 (PatchRaster.fillTriangle)
- scenario: At the default bake size of 256, overlay a contrasting rectangular stripe from x=50.25 to x=50.35 on a base patch from x=0 to x=100. The stripe maps to texel coordinates x=128.6375 through x=128.8925, missing every texel center. Every triangle in the stripe is skipped, so the stripe contributes zero color even when the baked mesh is magnified.
- evidence: read
- severity: low
- fix: packages/renderer/src/meshPaint/patchRaster.ts
- size: design
- cause: center-only sampling drops subtexel geometry
- confidence: sure

## Paints using independently registered programs evade raw fragment position checks
- where: packages/renderer/src/paintedBounds.ts:157 (paintReadsRawPosition)
- scenario: Register a shader containing gl_FragCoord.x through registerProgram, then register a paint whose bind returns its id, with programs omitted as PaintBinding allows. A text run using the paint in the atlas tier gets a cropped scratch pass, because paintReadsRawPosition sees no declared programs. Its shader reads x relative to the scratch buffer, so the text can show different colors from an outline-tier draw at the same screen position. The retained group check misses the same shader.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/scratchPass.ts, packages/renderer/src/paintKindTypes.ts
- size: design
- cause: source discovery depends on optional owned programs
- confidence: sure

## Warming multiple paints can leave a registry subscription after failure
- where: packages/renderer/src/paintKinds.ts:305 (warmPaintKinds)
- scenario: Warm two lazy paints together. One loader rejects immediately and the other is stuck awaiting a response. The public warm promise rejects, but the other waitForKind retains its LOADERS subscription until that load settles or its loader is replaced. Repeated warm calls after the failure each install another subscriber on the same pending loader.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKinds.ts
- size: function
- cause: sibling waits outlive Promise.all rejection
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

<!-- done: 5 findings, files read: 14 -->
