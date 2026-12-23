## Two-sample refit pieces can exceed the requested tolerance
- where: packages/geom/src/paths/fitRun.ts:92 (fitOne)
- scenario: A sampled run turns sharply between widely spaced samples and the refitter falls back to a two-sample piece. For a horizontal chord of length 30 and a perpendicular start tangent with the end tangent along the chord, chordPiece places the first control point 10 units off the chord, producing a midpoint 3.75 units off it even at tolerance 0.5. The two-sample branch accepts the piece without checking the deviation.
- evidence: read
- severity: medium
- size: function
- cause: unconditional two-sample acceptance with chord-sized handles
- confidence: sure

## A hole can reopen immediately after the offset closes it
- where: packages/geom/src/paths/growRegion.ts:285 (collapsed)
- scenario: Take the radius-5 four-cubic circular hole in growRegion.test.ts and grow by 5.02 with the default tolerance of 0.1. The offset endpoints pass through the center and lie on a residual loop at radius 0.02. They are about 4.98 units from the source, above the 4.92 cutoff, so the filter keeps a contour after the hole should have disappeared.
- evidence: read
- severity: low
- size: function
- cause: approximation slack used to decide topology
- confidence: likely

## A full shared edge can make an oppositely wound rectangle shrink
- where: packages/geom/src/paths/growRegion.ts:101 (crossOrOverlap)
- scenario: Grow M0 0 H30 V100 H0 Z M30 0 V100 H50 V0 Z by 2. The rectangles share their entire vertical edge. There are no interior overlap cuts or proper crossings, so the contours skip merging. Both probes on the right rectangle's first and longest edge land in fill. The fallback uses the overall positive winding, offsetting the negatively wound right rectangle inward and leaving (51,50) unfilled when it should be filled.
- evidence: read
- severity: medium
- size: function
- cause: full-span overlaps excluded by the interior-cut test
- confidence: sure

## Normalizing an exterior winding can turn a redundant contour into a hole
- where: packages/geom/src/paths/growRegion.ts:79 (growRegion)
- scenario: Grow M0 0 H100 V100 H0 Z M120 0 V40 H160 V0 Z M130 10 V30 H150 V10 Z by 2. The second and third rectangles both have negative winding and the third is entirely inside the second, so the entire right-hand shape starts filled. Growth reverses the second rectangle to match the larger positive rectangle but retains the third rectangle's negative winding because both of its sides already border fill. The third rectangle then cancels the grown second rectangle at (140,20).
- evidence: read
- severity: medium
- size: function
- cause: redundant filled contours survive boundary winding normalization
- confidence: sure

## A short handle can make the grown outline spike hundreds of units
- where: packages/geom/src/paths/growOffset.ts:83 (offsetSeg)
- scenario: Grow M0 0 C0.01 0 0 100 0 200 L-100 200 L-100 0 Z outward by 10 at the default tolerance. The initial signed curvature is about 666,667 per unit. Even after six halvings the first source handle is 0.01/64 units long, so the curvature multiplier still puts its offset handle over 1,000 units from the start. The depth-limit branch emits that cubic despite its error, sending the outline hundreds of units outward where the true offset is about 10 units out.
- evidence: read
- severity: medium
- size: function
- cause: depth-limit accept retains an unbounded derivative-matched handle
- confidence: sure

## Files read

packages/geom/src/paths/eulerSpiral.ts
packages/geom/src/paths/extremaAnchors.ts
packages/geom/src/paths/fairing.ts
packages/geom/src/paths/fitHandles.ts
packages/geom/src/paths/fitRun.ts
packages/geom/src/paths/growOffset.ts
packages/geom/src/paths/growRegion.ts
packages/geom/src/paths/handleEdits.ts
packages/geom/src/paths/joinAnchors.ts
packages/geom/src/paths/kneadPath.ts

<!-- done: 5 findings, files read: 10 -->
