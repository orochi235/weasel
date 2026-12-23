## Coincident gradient stops lose hard color and opacity transitions
- where: packages/lottie/src/read/styles.ts:49 (stopsOf)
- scenario: A linear gradient with red and blue both at offset 0.5 uses those two stops for a hard edge. The offset Set keeps one position and stopAt picks the first value there, so the exported appearance interpolates from red toward subsequent stops instead of switching immediately to blue. Coincident alpha stops lose the same kind of edge.
- evidence: read
- severity: medium
- size: function
- cause: deduplicated stop offsets without retaining both sides
- confidence: sure

## Trim edges can cross between shared key times without being reordered
- where: packages/lottie/src/read/shapes.ts:81 (ordered)
- scenario: Animate start from 0 to 70 with ease-out and end from 30 to 100 with ease-in over the same frames. With sufficiently steep easing, start overtakes end near mid-span even though the gap is 30 at both keys. The key-only check returns unchanged edges and emits no degradation warning, although Lottie draws the span between the lesser and greater values.
- evidence: read
- severity: medium
- size: function
- cause: crossing detection samples only key times
- confidence: sure

## A whole-turn trim offset cuts off an otherwise ordinary partial stroke
- where: packages/lottie/src/read/shapes.ts:111 (trimFor)
- scenario: A path with trim start 25%, end 75%, and offset 360 degrees should show the same middle half as offset zero. The importer adds 1 to both fractions and warns that the trim wraps, then passes 1.25 and 1.75 to the SVG trim, which clips the visible span away.
- evidence: read
- severity: medium
- size: line
- cause: trim offset is not reduced modulo a turn
- confidence: sure

## A simultaneous trim restarts in each child group without warning
- where: packages/lottie/src/read/shapes.ts:145 (leafOf)
- scenario: Put two child groups, each holding one equal-length line, ahead of a shared stroke and an enclosing trim with m=2 and edges 0% and 50%. Lottie draws half of their combined length, enough for one whole line. The importer trims both lines to half length. Each leaf sees only one outline so the per-leaf count cannot detect this degradation.
- evidence: read
- severity: medium
- size: design
- cause: a shared trim is resolved per paint leaf
- confidence: sure

## Export drops round-cap dot contours without a warning
- where: packages/lottie/src/shape.ts:10 (lottieShapesOf)
- scenario: Parse SVG path data M5 5 L5 5 M10 5 L20 5 with a solid round-cap stroke and export it. The first subpath is a visible dot, as documented by the cubic contour converter. Its default drops the zero-length contour before Lottie serialization, so only the second subpath survives.
- evidence: read
- severity: medium
- fix: packages/lottie/src/write.ts
- size: design
- cause: geometry conversion drops painted zero-length contours
- confidence: sure

## Export turns a collapsed group into a visible line
- where: packages/lottie/src/write.ts:105 (leafOf)
- scenario: Export a stroked rectangle under a group transform of scale(0, 1), a common hidden pose at the start of a reveal. SVG draws nothing under that singular transform. placedBy returns null for the singular matrix, so the exporter bakes the collapse into the vertices and keeps the stroke. The area-based width scale makes a normal stroke zero, but a screen-width stroke retains its full width and draws a vertical line.
- evidence: read
- severity: medium
- size: function
- cause: singular placement falls back to baking
- confidence: sure

## Trim tracks on a stroke omitted during export disappear without a track warning
- where: packages/lottie/src/write.ts:226 (layerOf)
- scenario: Export a filled path with a gradient stroke and an animated trim end. The gradient warning says the stroke is skipped, and strokeOf returns null. The trim's track is accepted by the planner and consumed for this layer, but the warning guard checks the input stroke, so no diagnostic says that the supported trim target was dropped.
- evidence: read
- severity: low
- size: line
- cause: trim warning tests source stroke instead of emitted stroke
- confidence: sure

## Paint opacity animations starting at zero never reveal the paint
- where: packages/lottie/src/read/styles.ts:109 (readStyle)
- scenario: Import a solid fill or stroke whose opacity animates from 0% to 100%, and play it through the README's SVG drafting and binding flow. The paint starts with opacity zero and its animated source supplies no base alpha. The draft cannot divide out the zero starting value, so the binder multiplies every sampled opacity by the retained base of zero. The paint should become visible.
- evidence: read
- severity: high
- size: line
- cause: missing unfaded paint alpha in opacity provenance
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

<!-- done: 8 findings, files read: 8 -->
