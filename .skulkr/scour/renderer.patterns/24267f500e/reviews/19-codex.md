## Displacing a failed tile can strand a retained group without its fill
- where: packages/renderer/src/patterns/resolveSpec.ts:141 (build)
- scenario: Retain a group drawn while a valid tile temporarily cannot get a 2D context. Before its backoff expires, resolve enough other failing specs to push it out of the bounded failure map. Once 2D contexts work again, the pre-frame retry no longer knows about that tile. If the retained surface is reused and nothing else invalidates it, it keeps compositing the blank fill without looking up the texture id again.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSources.ts
- size: design
- cause: retry eviction loses the only record of a retained texture miss
- confidence: sure

## The property-test fixture collapses small coefficient ranges to zero
- where: packages/renderer/src/pbt.fixture.ts:40 (spread)
- scenario: The batchStage property test uses spread(-0.01, 0.01) for the x and y slopes of seven vertex attributes. Rounding its bounds to the 1/64 grid leaves only zero, so all attributes are constant across each primitive. The property can pass with broken interpolation at clipped vertices even though it is intended to exercise affine attributes.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchStage.pbt.test.ts
- size: line
- cause: fixed grid is coarser than the coefficient range
- confidence: sure

## A revived tile can be evicted during its own lookup
- where: packages/renderer/src/patterns/resolveSpec.ts:163 (revive)
- scenario: Fill the tile cache, unregister its oldest handle through the public API, and look that handle up for drawing. If a texture-registry subscriber resolves one new tile when it sees the old handle reappear, the nested build evicts the revived bitmap before revive records its use. The original getTexture call returns null despite a ready bitmap at lookup time.
- evidence: read
- severity: low
- size: line
- cause: LRU touch follows synchronous publication
- confidence: sure

## A conic gradient's start ray can miss the transformed geometry
- where: packages/renderer/src/placedPaintThrough.ts:43 (placedPaintThrough)
- scenario: Take a local conic gradient starting at angle π/4 through a 2× horizontal scale. Its start ray should follow (2, 1), at about 26.6°, even if the rest of the sweep is approximated. The function adds the angle of the matrix's first column, which is zero here, so the seam stays at 45°.
- evidence: read
- severity: medium
- size: line
- cause: rotation of the x axis substituted for the transformed start ray
- confidence: sure

## An intervening ID read changes which programs drawnPrograms uses
- where: packages/renderer/src/rendererTypes.ts:40 (RenderIdsOptions.drawnPrograms)
- scenario: Render with shader A, re-register that shader with replace:true as B with different alpha coverage, then call renderIds with default options. On WebGL the ID frame installs B in the shared program cache and deletes A. A subsequent renderIds with drawnPrograms:true now uses B even though the visible frame was drawn with A, so picking can disagree with what the user sees.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: latest compiled program doubles as the last visible frame's program
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/placedPaintThrough.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 5 findings, files read: 10 -->
