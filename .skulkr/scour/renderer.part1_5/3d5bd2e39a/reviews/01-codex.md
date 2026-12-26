## Placed marker commands disagree with live rendering at rounded mid-marker vertices
- where: packages/renderer/src/markerCommands.ts:119 (placedMarkerCommands)
- scenario: Put a mid marker on the middle vertex of an open two-segment path with a rounded corner. The helper passes the authored path to markerPlacements, which uses the corner expansion's anchor-source map to place one head per authored vertex. The live renderer expands the path in withCornersResolved before it passes the path to drawHeads. On that expanded path the source map is gone, so the two endpoints of the corner curve look like separate authored vertices and can each get a head. The helper and live rendering should agree on both the count and the placement.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/pathPaint.ts, packages/renderer/src/draw/cornersResolved.ts
- size: function
- cause: authored anchor mapping lost before live marker placement
- confidence: sure

## Exporting only own-paint marker commands loses fill-before-outline ordering
- where: packages/renderer/src/markerCommands.ts:123 (placedMarkerCommands)
- scenario: Export a gradient stroke to PDF with a carried marker that has an opaque solid fill and a default line-painted outline. Live rendering draws the fill and then the outline. The PDF outline fallback draws the line-painted outline as part of strokeToPath first, then appends the helper's own-paint fill. The fill covers the inner half of the outline. The split export API needs to preserve the paint order of the head parts.
- evidence: read
- severity: medium
- fix: packages/pdf/src/strokeOps.ts, packages/stroke/src/strokeToPath.ts
- size: design
- cause: grouping head draws by paint frame discards their compositing order
- confidence: sure

## The marker benchmark silently runs every case when the filter value is missing
- where: packages/renderer/src/markerStrokes.bench.ts:18 (arg)
- scenario: Run the documented fleet benchmark command with a trailing --only after the output path, such as when an unquoted filter variable expands to nothing. The missing value becomes an empty regular expression, so the benchmark appends samples for the entire matrix to the comparison file. A present --only with no value should fail before running or writing samples.
- evidence: read
- severity: low
- fix: packages/renderer/src/markerStrokes.bench.ts
- size: function
- cause: missing option values are treated as absent options
- confidence: sure

## Marker command helpers accept unresolved screen sizes as world sizes
- where: packages/renderer/src/markerCommands.ts:107 (placedMarkerCommands)
- scenario: At 3× zoom, pass a width-2 stroke with `markerEnd: { key: 'dot', size: { px: 12 } }` to markerDrawCommands with the resolved width and the spaces returned by resolveStrokeLengths. Keeping the original stroke typechecks, and the helper's documentation describes passing those spaces. Uniform zoom produces empty spaces, and markerPlacements resolves the raw size at scale 1. The returned marker unit spans 36 screen pixels instead of 12. The parameter type should require the resolved stroke returned alongside the spaces.
- evidence: read
- severity: medium
- fix: packages/renderer/src/markerCommands.ts, packages/p-touch/src/lbx/shapes.ts
- size: design
- cause: resolved marker placement accepts unresolved marker refs
- confidence: sure

## Files read

packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 4 findings, files read: 7 -->
