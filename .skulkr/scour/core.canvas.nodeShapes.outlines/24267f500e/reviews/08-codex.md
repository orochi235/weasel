## An undashed arrow makes the whole shaft grabbable at the arrowhead's width
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:58 (inkCovers)
- scenario: Pick a straight, unfilled path with a 2-unit painted stroke and a large end arrow. A point halfway along the shaft, several units clear of the painted line, hits because the end marker's reach is added to the distance threshold along the entire path. Adding a dash switches picking to the actual stroke region and removes that false hit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: a marker's broad-phase reach is used as shaft width in the point test
- confidence: sure

## A marker-only arrow can be grabbed in empty space in front of its tip
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:110 (headsCover)
- scenario: On a horizontal line ending at (100, 0), give the stroke no line paint and an end marker with its own fill, size 4, and drawing `M0 0 L-3 1.5 L-3 -1.5 Z`. A zero-slop pick at (105, 0) hits the bounding circle around the marker anchor, while the arrow paints entirely at x ≤ 100. Area picking already uses the actual head regions.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: an anchor-centered reach disk substitutes for painted marker geometry
- confidence: sure

## Undashed stroke picking misses square caps and miter tips
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:60 (inkCovers)
- scenario: Give an unfilled rect at (0, 0) a centered 20-unit miter stroke. At zero slop, (-8, -8) is visibly inside the miter but farther than 10 units from the outline, so the point test misses. The same miss occurs at (108, 8) on the square cap of a 20-unit horizontal stroke ending at (100, 0).
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: centerline distance cannot express square caps or miter joins
- confidence: sure

## A stretched undashed stroke keeps its unstretched pick width
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:60 (inkCovers)
- scenario: Apply a pose transform that triples the y scale to an unfilled rect with a 10-unit world stroke. At its top edge, a point 10 world units outside the transformed silhouette is visibly within the 15-unit stroke half-width. The undashed path compares the point to a 5-unit threshold around the already transformed outline. A dashed stroke builds its pick region in local coordinates and carries it through the transform.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: world stroke reach is applied after framing only the centerline
- confidence: sure

## The widest vertex sets the pick width of every segment of an undashed stroke
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)
- scenario: Draw an unfilled path with several straight segments, 2-unit vertex widths at both ends of the first segment, and 20-unit vertex widths at the far end. A point 8 units from the middle of the first segment picks the path although that segment paints only 1 unit to its side. The dashed branch uses the tessellated widths along the ribbon.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: a maximum width used for the broad phase is reused for the point test
- confidence: sure

## Animated trim can move an end marker outside the drawn box
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:255 (drawnStrokeBounds)
- scenario: Paint a path pose along `M0 50 L50 0 L100 50` with a 2-unit butt stroke and a size-10 dot at the end. Start with the full stroke and animate trim end to 0.5. The painter moves the dot to the apex, where it draws approximately 12 units above y=0. Drawn bounds still use the full ribbon and the dot at (100, 50), so the selection box misses the moving dot at the apex.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pathPosePainter.ts, packages/core/src/canvas/nodeShapeTypes.ts
- size: design
- cause: the stable trim envelope covers ribbon caps but measures heads only at authored and untrimmed positions
- confidence: sure

## A dashed rect adds stroke extent on sides with no visible dash
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:163 (poseOutlineDrawnBounds)
- scenario: Give a 100×100 rect a centered 10-unit butt stroke with dash pattern [10, 300]. At most one short run per cycle paints, leaving the entire right and bottom edges uninked. The uniform-outset shortcut adds 5 units on those sides anyway, putting the stroke-inclusive selection box past both the pose and the paint. Shape paths measured from the tessellated ribbon can preserve the pose box without adding ink where it is absent.
- evidence: read
- severity: low
- size: line
- cause: ordinary dashes are treated as an even outline outset
- confidence: sure

## The uniform drawn box uses requested pixels while the renderer draws snapped widths
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:210 (outsetPoseBox)
- scenario: Draw a rect with a centered 1-pixel stroke at scale 1.05. The renderer resolves the width at snapped scale 1, drawing a half-width of 0.5 world units, while the shortcut returns 0.5/1.05 world units. Selection chrome and drawn-box consumers get an extent smaller than the rendered stroke at ordinary continuous zoom values.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: the uniform bounds shortcut bypasses renderer stroke-width quantization
- confidence: sure

## A trimmed outer rect stroke can paint outside the pick window at its start
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:35 (trimmedOutline)
- scenario: On an unfilled 100×100 rect at the origin, use a 20-unit outer miter stroke with butt caps and trim from 0 to 0.1. The renderer shifts the stroke centerline out to (-10, -10) at the start and paints (-9, -19). The pick window starts at the authored corner (0, 0), so that point is more than 20 units from its trimmed centerline and misses at zero slop.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: trim picking uses the authored rect's centerline in place of the shifted stroke rect
- confidence: sure

## Files read
packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts

<!-- done: 9 findings, files read: 6 -->
