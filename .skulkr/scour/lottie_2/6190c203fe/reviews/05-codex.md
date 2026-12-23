## Trim edges can cross between keys without being reordered
- where: packages/lottie/src/read/shapes.ts:81 (ordered)
- scenario: Animate start from 20% to 70% with fast ease-out and end from 30% to 80% with slow ease-in over the same interval. End exceeds start at both keys, but start exceeds end around the midpoint. The early return passes through the inverted interval and suppresses the crossing warning, although Lottie draws between the lesser and greater values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: crossing detection checks signs only at key times
- confidence: sure

## Hard gradient stops become ramps
- where: packages/lottie/src/read/styles.ts:49 (stopsOf)
- scenario: A gradient with red stops at 0 and 0.5 and blue stops at 0.5 and 1 should switch immediately from red to blue at 0.5. The set drops the second midpoint and stopAt takes the first, so the right half fades from red to blue. Coincident opacity stops suffer the same loss.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate stop offsets are collapsed
- confidence: sure

## Reordering trim edges turns held steps into sweeps
- where: packages/lottie/src/read/shapes.ts:97 (ordered)
- scenario: Hold start at 0% until frame 30, jump it to 80%, and keep end at 50%. The crossing search inserts a sample just before the jump, but the fallback emits only linear keys. The 50% to 80% segment is reached through a sweep near the discontinuity rather than by switching instantly from [0%, 50%] to [50%, 80%]. With a hold that jumps exactly onto the other edge at frame 30 and passes it at a later key, the zero sign skips the crossing sample and the sweep lasts the entire hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback discards hold easing and skips crossings with a zero endpoint sign
- confidence: sure

## Whole turns in a trim offset change the visible segment
- where: packages/lottie/src/read/shapes.ts:111 (trimFor)
- scenario: A stroke trimmed from 20% to 70% with offset 360 degrees shows the same segment as offset zero in Lottie. The import shifts both edges by one path length and warns that they wrap, leaving the stroke cut off instead of showing 20% through 70%.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: offset converted to turns without reducing modulo one turn
- confidence: sure

## Masks can be dropped without a warning when the mask flag is omitted
- where: packages/lottie/src/read/vocabulary.ts:78 (LAYER_KEYS)
- scenario: Import a shape layer with a nonempty masksProperties array containing a normal add mask and omit the optional hasMask flag. The import draws the full layer and suppresses its mask loss warning, although the mask list itself describes the clipping.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: warning requires a redundant flag
- confidence: likely

## Animated miter limits fall back to the scalar limit instead of holding their first key
- where: packages/lottie/src/read/styles.ts:83 (strokeOf)
- scenario: Import a miter-joined stroke with ml set to 4 and ml2 animated from 8 to 2. The vocabulary warns that the import holds the first value, but the stroke always gets 4. A corner requiring a miter ratio of 6 is beveled from the start instead of opening with a miter.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/json.ts, packages/lottie/src/read/vocabulary.ts
- size: function
- cause: the reader ignores the animated miter property
- confidence: sure

## Export drops round-capped dot subpaths
- where: packages/lottie/src/shape.ts:10 (lottieShapesOf)
- scenario: Pass parseSvg output containing a round-capped stroked path such as M5 5 L5 5 M10 10 L30 10 to writeLottie. The first subpath should draw a dot but the default contour conversion erases it, and the export silently keeps only the second subpath.
- evidence: read
- severity: medium
- fix: packages/lottie/src/write.ts
- size: function
- cause: contour conversion drops zero-length drawn subpaths
- confidence: sure

## Export draws fills above their strokes
- where: packages/lottie/src/write.ts:234 (layerOf)
- scenario: Export an opaque blue filled rectangle with a thick red centered stroke. Both the trimmed and untrimmed branches put the fill later in Lottie's shape stack, where it draws over the inner half of the stroke. SVG draws the stroke over the fill and shows its full width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reversed fill and stroke stacking in both group layouts
- confidence: sure

## Trim tracks silently disappear when the stroke paint is none
- where: packages/lottie/src/write.ts:226 (layerOf)
- scenario: Export a drawn path with an explicit stroke object whose paint is none and an animated trim end. strokeOf returns null, but the warning checks the original stroke object and the trim branch checks the serialized stroke. The track disappears without the promised loss warning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: warning and trim emission test different stroke representations
- confidence: sure

## A single sequential trim restarts in each child group
- where: packages/lottie/src/read/shapes.ts:145 (leafOf)
- scenario: Put two equal-length stroked lines in separate sibling groups and apply one parent trim with m: 2 and edges 0% to 50%. Lottie lays the lines end to end and reveals one whole line. Each imported leaf gets its own 0% to 50% trim, revealing half of each, with no warning because each leaf holds one outline.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: sequential trim length is calculated independently for each leaf
- confidence: sure

## A full-length trim with a partial-turn offset cuts away part of the stroke
- where: packages/lottie/src/read/shapes.ts:113 (trimFor)
- scenario: Leave a trim at start 0% and end 100% and set the offset to 180 degrees. Lottie still draws the whole stroke because the range covers a full turn. The import emits [0.5, 1.5] and warns that the range is cut off at the end, leaving the first half missing. This case needs no split range because the whole path is visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offset applied before recognizing full coverage
- confidence: sure

## Default export bounds can crop paths that were written unclipped
- where: packages/lottie/src/write.ts:288 (writeLottie)
- scenario: Export a 100-by-100 rectangle in an SVG group with a 25-by-25 clip and omit viewBox. The writer warns the rectangle is written unclipped and emits its whole shape, but svgBoundsOf applies the clip when selecting the canvas. The 25-by-25 canvas still crops the exported rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inferred canvas includes clipping the writer discards
- confidence: sure

## Files read

packages/lottie/src/read/shapes.ts
packages/lottie/src/read/styles.ts
packages/lottie/src/read/transform.ts
packages/lottie/src/read/vocabulary.ts
packages/lottie/src/shape.ts
packages/lottie/src/types.ts
packages/lottie/src/write.ts
packages/lottie/src/writeCoverage.ts

<!-- done: 12 findings, files read: 8 -->
