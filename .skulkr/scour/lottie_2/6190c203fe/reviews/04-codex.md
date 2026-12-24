## Trim edges can cross between keys without detection
- where: packages/lottie/src/read/shapes.ts:76 (ordered)
- scenario: Key start from 0% to 80% with a strong ease-out and end from 20% to 100% with a strong ease-in at the same two times. Start can exceed end halfway through even though it is less at both keys. The importer keeps the inverted tracks without warning, so the stroke disappears where Lottie swaps the edges and draws the span.
- evidence: read
- severity: medium
- size: function
- cause: ordering tested only at key times
- confidence: sure

## Duplicate gradient stops lose their hard edge
- where: packages/lottie/src/read/styles.ts:44 (stopsOf)
- scenario: A red-to-blue gradient with red and blue stops both at 50% should change color sharply there. The Set retains a single 50% offset and stopAt selects the first stop, so the transition on the blue side is interpolated or the blue stop is lost altogether. The same collapse affects paired opacity stops.
- evidence: read
- severity: medium
- size: function
- cause: deduplication of semantically distinct stops
- confidence: sure

## Whole turns in a trim offset erase otherwise visible strokes
- where: packages/lottie/src/read/shapes.ts:111 (trimFor)
- scenario: An exported trim from 0% to 50% with an offset of 360 degrees should show the first half, just as offset 0 does. The importer adds 1 to both edges, turning the interval into [1, 1.5], which clips to empty. Normalizing the offset first also avoids a spurious wrap warning.
- evidence: read
- severity: medium
- size: line
- cause: unnormalized angular offset
- confidence: sure

## A simultaneous trim restarts in every child group
- where: packages/lottie/src/read/shapes.ts:141 (leafOf)
- scenario: Two sibling groups each contain a single open line, followed in their parent by a simultaneous trim (m: 2) from 0% to 50% and a shared stroke. Lottie trims the combined lengths, so two equal lines yield one fully drawn line. The importer trims half of each line, with no warning since each leaf receives just one outline.
- evidence: read
- severity: medium
- size: design
- cause: shared trim evaluated per leaf
- confidence: likely

## A scale animation that starts at zero opens at full size in the imported SVG
- where: packages/lottie/src/read/transform.ts:146 (chainOf)
- scenario: A standard pop-in animates both scale axes from 0% to 100%. The first image should be invisible, but the importer places the SVG group at its neutral scale, so the imported nodes display it at full size until playback binds and applies a frame.
- evidence: read
- severity: medium
- size: design
- cause: neutral bind matrix reused as the visible initial transform
- confidence: sure

## Round-capped dots vanish from Lottie exports
- where: packages/lottie/src/shape.ts:10 (lottieShapesOf)
- scenario: Export a stroke with a round cap on an SVG subpath such as M5 5 L5 5. The SVG draws a dot. The cubic contour conversion defaults to dropping this subpath, so the written layer has no shape for the dot and emits no loss warning.
- evidence: read
- severity: low
- fix: packages/lottie/src/write.ts
- size: function
- cause: point contours dropped during conversion
- confidence: sure

## Trim tracks disappear without a trim warning when the stroke cannot be written
- where: packages/lottie/src/write.ts:226 (layerOf)
- scenario: Export a path with a solid fill, a gradient stroke, and a trim.end track. The writer reports the lost gradient stroke, then consumes the trim track without identifying the lost animation because node.stroke exists even though strokeOf rejected it. The documented per-track loss reporting should identify the skipped track.
- evidence: read
- severity: low
- size: line
- cause: warning checks the source stroke instead of the exported stroke
- confidence: sure

## Subframe playback can render a trim crossing that the exporter never checks
- where: packages/lottie/src/write.ts:199 (trimOf)
- scenario: Use 30 fps and animate both trim edges between the same two keys within one frame, with the start easing ahead of the end and passing it briefly between keys. A player interpolating subframes draws the swapped span, while the SVG trim is empty then. Both key times and every integer frame can pass the warning check.
- evidence: read
- severity: low
- size: function
- cause: crossing detection samples only integer frames and keys
- confidence: likely

## Anchor-paced trim animation is exported as distance-paced
- where: packages/lottie/src/write.ts:229 (layerOf)
- scenario: Animate trim.end to 0.5 on a path with two connected segments of lengths 10 and 90 and a stroke trim with pace set to anchor. The source reaches the first join. The writer sends 50% directly to Lottie, which reaches 40 units past that join, without warning. The static fallback goes through trimEdgesOf, which accounts for pace.
- evidence: read
- severity: medium
- size: design
- cause: animated trim values bypass pace conversion
- confidence: likely

## A layer with masks can be drawn unclipped without a warning
- where: packages/lottie/src/read/vocabulary.ts:78 (LAYER_KEYS)
- scenario: Import a Lottie shape layer with a nonempty masksProperties array containing a normal additive mask, and omit the optional hasMask flag. The importer drops the mask, and its loss rule suppresses the warning because hasMask is absent. A mask described by the array should trigger the unsupported-mask warning.
- evidence: read
- severity: medium
- size: line
- cause: loss detection requires a redundant flag
- confidence: likely

## Files read

packages/lottie/src/read/shapes.ts
packages/lottie/src/read/styles.ts
packages/lottie/src/read/transform.ts
packages/lottie/src/read/vocabulary.ts
packages/lottie/src/shape.ts
packages/lottie/src/types.ts
packages/lottie/src/write.ts
packages/lottie/src/writeCoverage.ts

<!-- done: 10 findings, files read: 8 -->
