## Trim edges can cross between matching key times without being reordered
- where: packages/lottie/src/read/shapes.ts:78 (ordered)
- scenario: Animate both edges from 0% to 100% on the same two keyframes, with the start easing out quickly and the end easing in slowly. The gaps at both keys are zero, so the function keeps the edges in source order even while the start is ahead of the end. Lottie draws from the lesser to the greater edge throughout.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: function
- cause: crossing detection only tests key times
- confidence: sure

## Gradient import smooths out hard color stops
- where: packages/lottie/src/read/styles.ts:47 (stopsOf)
- scenario: A gradient with red stops at 0 and 0.5 followed by blue stops at 0.5 and 1 should switch sharply at the midpoint. The set of offsets retains a single 0.5 and stopAt picks red there, so the second half blends gradually into blue. Coincident opacity stops lose their hard transitions by the same mechanism.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/styles.ts
- size: function
- cause: duplicate stop offsets discarded
- confidence: sure

## A whole turn of trim offset displaces the cut off the path
- where: packages/lottie/src/read/shapes.ts:111 (trimFor)
- scenario: A trim with start 25%, end 75%, and a static offset of 360 degrees should draw the same middle half as offset 0. The importer adds 1 to both edges and clips the resulting interval beyond the end. Whole turns should be removed before testing whether a trim wraps.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: line
- cause: offset converted without reducing whole turns
- confidence: sure

## A combined trim restarts at every subgroup
- where: packages/lottie/src/read/shapes.ts:145 (leafOf)
- scenario: Two sibling groups each contain a same-length open path. A shared 0%–50% trim in mode 2 and a shared stroke follow the groups. The trim should draw one path's worth of length from the combined sequence. Each subgroup instead gets its own 0%–50% trim and draws half of its own path, with no warning.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: design
- cause: combined trim evaluated per emitted leaf
- confidence: sure

## An inherited gradient moves with each subgroup instead of spanning them
- where: packages/lottie/src/read/shapes.ts:148 (leafOf)
- scenario: Put identical rectangles in sibling groups translated apart, with a single linear gradient fill after both groups. Lottie evaluates that gradient in the enclosing group's coordinates. The importer attaches the same endpoints to the two child leaves in their respective group frames, so the gradient shifts with each rectangle and repeats.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts, packages/lottie/src/read/styles.ts
- size: design
- cause: shared paint loses its declaring coordinate frame
- confidence: likely

## Export drops round-capped dot subpaths
- where: packages/lottie/src/shape.ts:10 (lottieShapesOf)
- scenario: Export a path containing a normal segment and a separate explicit zero-length segment such as M5 5 L5 5, with a round-capped stroke. SVG draws a dot at that segment. The contour converter defaults to dropping dot contours, so the Lottie layer omits the dot without warning.
- evidence: read
- severity: medium
- fix: packages/lottie/src/shape.ts, packages/lottie/src/write.ts
- size: function
- cause: contour conversion discards drawable zero-length segments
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

<!-- done: 6 findings, files read: 8 -->
