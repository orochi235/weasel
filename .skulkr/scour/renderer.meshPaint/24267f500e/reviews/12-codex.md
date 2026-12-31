## An offset ramp can throw during conversion on a CSS variable
- where: packages/renderer/src/meshPaint/meshPaint.ts:158 (meshFromStops)
- scenario: Convert a CSS ramp with stops `var(--accent)` at -0.2 and blue at 0.8. The conversion throws while baking the color at zero. Move the first stop to zero and the same color is carried into the result without a throw. The mesh renderer already handles unreadable color strings by skipping the patch and warning, so the conversion should also handle an unresolved color without aborting.
- evidence: read
- severity: medium
- size: function
- cause: boundary sampling parses every stop with a throwing parser
- confidence: sure

## Clipping an OKLCh ramp changes colors inside the retained interval
- where: packages/renderer/src/meshPaint/meshPaint.ts:158 (meshFromStops)
- scenario: Convert a shorter-hue, uneased OKLCh ramp from red at -0.5 to blue at 1. The original ramp interpolates the polar coordinates of the two original endpoints and clips each resulting sample to sRGB. The mesh uses the already sRGB-clipped and quantized sample at zero as a new endpoint, so it follows a different OKLCh path inside the box even though neither documented exception applies.
- evidence: read
- severity: medium
- size: design
- cause: gamut-clipped boundary color replaces an interpolation endpoint
- confidence: sure

## Dragging a coincident corner can tear a shared edge
- where: packages/renderer/src/meshPaint/handles.ts:97 (meshHandles)
- scenario: Make a triangular Coons patch by placing corners 0 and 1 together and collapsing their connecting edge. Give it a neighbor sharing edge 1–2. The neighbor's copy of corner 1 joins the first handle at that position, which belongs to corner 0. Dragging that handle moves the neighbor's endpoint and leaves the first patch's actual seam endpoint behind. The matching cubic already identifies the endpoint that should move with the neighbor.
- evidence: read
- severity: medium
- size: design
- cause: corner matching chooses the first coincident point without checking the shared edge
- confidence: sure

## A transparent patch can change the color at an existing seam
- where: packages/renderer/src/meshPaint/patchRaster.ts:51 (SplitTexels.paint)
- scenario: Bake adjoining opaque red and blue rectangular patches in that order with their seam at 16/31 of a 32-texel bake. At the seam column the blue patch selects a side it covers. Append a fully transparent copy of the red patch. The per-side RGBA values stay the same, but the copy switches the displayed side to the red half, changing the seam texels and the filtered pixels around them. A zero-alpha source-over layer should leave the existing color intact.
- evidence: read
- severity: medium
- size: function
- cause: side selection ignores source alpha
- confidence: sure

## A visible narrow band can disappear between bake samples
- where: packages/renderer/src/meshPaint/patchRaster.ts:141 (PatchRaster.fillTriangle)
- scenario: Convert a ramp with a two-pixel flat accent stripe across a 6000-pixel-wide shape at 1×. The renderer caps its bake at 2048. When the stripe lies between two texel centers, none of its triangles claims a texel and the stripe disappears. Placing it over a sample instead makes it appear, though its width and color are unchanged.
- evidence: read
- severity: medium
- size: design
- cause: center-only rasterization drops features narrower than a bake texel
- confidence: sure

## A null color in a saved patch passes validation and crashes drawing
- where: packages/renderer/src/meshPaint/surface.ts:72 (isValidPatch)
- scenario: Load a document mesh with twelve valid points and a corner color list of `["red",null,"blue","blue"]`. The guard accepts it on length alone. The normal mesh bind passes it through `meshBounds` and `drawableColors` to `tryParseColor(null)`, which throws on `.trim()`. A malformed patch loaded from a document should be skipped like a patch with a missing color list.
- evidence: read
- severity: medium
- fix: packages/renderer/src/meshPaint/bake.ts
- size: function
- cause: the generic patch guard checks color count without validating renderer color types
- confidence: sure

## An undrawn collapsed patch shifts the stops extracted from visible patches
- where: packages/renderer/src/meshPaint/meshPaint.ts:181 (meshStops)
- scenario: Give a mesh an ordinary red-to-blue square from x=0 to 1 and a distant green patch from x=2 to 3 whose twelve points all lie on one horizontal line. Drawing uses only the square. Switching the mesh to a linear gradient through the paint-kind registry includes the green line and normalizes the visible square's blue stop to 1/3. The resulting gradient should describe the visible mesh's top edge.
- evidence: read
- severity: medium
- size: function
- cause: stop extraction checks patch shape without checking whether the patch draws
- confidence: sure

## Disjoint narrow patch tips can composite as if they overlap
- where: packages/renderer/src/meshPaint/patchRaster.ts:176 (sidesCovered)
- scenario: Place two half-transparent triangular patch tips at the same texel center. Let one open at angles from 5° to 10° and the other from 15° to 20°. The wedges have disjoint interiors, and neither contains a probe ray. Both choose the first-quadrant ray as their fallback, so the shared tip reads about 75% alpha instead of at most 50%.
- evidence: read
- severity: low
- size: design
- cause: disjoint wedges can share a fallback coverage bit
- confidence: sure

## Files read

packages/renderer/src/meshPaint/bakeCache.ts
packages/renderer/src/meshPaint/handles.ts
packages/renderer/src/meshPaint/index.ts
packages/renderer/src/meshPaint/meshPaint.ts
packages/renderer/src/meshPaint/meshShader.ts
packages/renderer/src/meshPaint/patchRaster.ts
packages/renderer/src/meshPaint/surface.ts

<!-- done: 8 findings, files read: 7 -->
