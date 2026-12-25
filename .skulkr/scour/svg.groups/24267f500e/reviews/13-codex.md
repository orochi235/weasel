## Live effects can retain references to omitted fallback leaves
- where: packages/svg/src/draftSpecs.ts:57 (svgDraftSpecs)
- scenario: An effect opens live and its fallback child mark is omitted. A later effect names that mark as its source. The source is in the precomputed readable set, so the second effect opens live with an id that will never be added. It should use its fallback when the source is absent.
- evidence: read
- severity: medium
- size: function
- cause: source eligibility ignores omitted subtrees
- confidence: sure

## Percent-encoded fragments can select the wrong element
- where: packages/svg/src/fragment.ts:15 (atFragment)
- scenario: With ids `a%20b` and `a b` in the same SVG, a reference to `#a%20b` selects the literal percent id, even though decoding the URL fragment names `a b`.
- evidence: read
- severity: low
- size: line
- cause: raw lookup takes precedence over URL decoding
- confidence: sure

## Copies of an unboxed group lose its inherited paint
- where: packages/svg/src/fromKit.ts:206 (svgNodesFromKit)
- scenario: Export a group with a red solid fill, a child set to inherit, and a translated copy. Both children are emitted as inheriting, but the red fill is written on the original content group only. The copied content group is its sibling, and the copied child takes SVG's default black or an ancestor's fill.
- evidence: read
- severity: medium
- size: function
- cause: paint attached inside only the original branch
- confidence: sure

## Framed text freezes when an enclosing opacity animates
- where: packages/svg/src/draftWalk.ts:131 (visitFramedText)
- scenario: Import a document with a framed text group under a group whose opacity animates from 0.5 to 1. The draft bakes in 0.5 but has no fade record, so the glyphs and background cannot follow the enclosing animation.
- evidence: read
- severity: medium
- size: function
- cause: framed text push omits the unfaded data callback
- confidence: sure

## Clipped mark import counts static opacity twice in an animated fade
- where: packages/svg/src/draftWalk.ts:67 (visitFaded)
- scenario: Import a recognized mark wrapper with an outer clip and opacity 0.5 under a group with an opacity animation. The synthetic clipping group wraps an unclipped copy that retains the 0.5 opacity. The scalar used to build the draft counts it once, but the animation fade walk visits both copies and records 0.25 as the static multiplier.
- evidence: read
- severity: medium
- size: function
- cause: redispatch of the same opacity through the fade walk
- confidence: sure

## A framed text body's own group opacity disappears on import
- where: packages/svg/src/draftWalk.ts:126 (visitFramedText)
- scenario: Edit a shadowed text frame's inner group to set opacity to 0.5 while leaving its text and box in place. The importer recognizes the frame and uses the outer opacity for both its text and background. The inner opacity should dim both while leaving the shadow alone.
- evidence: read
- severity: low
- size: function
- cause: frame collapse does not walk the inner group
- confidence: sure

## A zero-height viewport matches any finite aspect-ratio equality
- where: packages/svg/src/media.ts:170 (close)
- scenario: An SVG with width 100 and height 0 gives an infinite aspect ratio. The query (aspect-ratio: 1) then matches because the difference and tolerance are both Infinity. The ratio is not square.
- evidence: read
- severity: low
- size: line
- cause: relative tolerance accepts an infinite difference
- confidence: sure

## Paint server indexing can select a later duplicate id
- where: packages/svg/src/elements.ts:27 (collectElementsByTag)
- scenario: A rect has id="paint" and a later linearGradient repeats that id. The gradient table ignores the earlier declaration and resolves url(#paint) to the later gradient, while document lookup finds the rect and cannot use it as a gradient.
- evidence: read
- severity: low
- size: function
- cause: id deduplication happens after tag filtering
- confidence: sure

## Media queries and percentages resolve the same root dimensions differently
- where: packages/svg/src/lengths.ts:95 (outerSide)
- scenario: An SVG with width="10em" and an unconditional stylesheet setting the SVG font size to 20px can resolve a child width="50%" against 200px while media queries see the same outer width as 160px. A rule conditioned on min-width: 180px is consequently skipped.
- evidence: read
- severity: low
- fix: packages/svg/src/media.ts
- size: design
- cause: media initialization and percentage resolution use different cascades
- confidence: likely

## Absolute glyph positions lose their individual text anchors
- where: packages/svg/src/glyphShifts.ts:295 (foldTextPositions)
- scenario: Import measurable SVG text with `text-anchor="middle" x="40 100"` and glyphs `Wi`. Each absolute x starts a chunk, so each glyph should center on its own x. Folding positions into spacing lays out the two glyphs as a single centered line, so their individual centers no longer match the supplied positions.
- evidence: read
- severity: medium
- size: design
- cause: absolute chunks collapsed into one anchored line
- confidence: likely

## Files read

packages/svg/src/draftPaint.ts
packages/svg/src/draftPose.ts
packages/svg/src/draftSceneMeta.ts
packages/svg/src/draftSpecs.ts
packages/svg/src/draftTakes.ts
packages/svg/src/draftWalk.ts
packages/svg/src/dropped.ts
packages/svg/src/elements.ts
packages/svg/src/fadePaint.ts
packages/svg/src/fileText.ts
packages/svg/src/fillPaint.ts
packages/svg/src/fontSize.ts
packages/svg/src/fragment.ts
packages/svg/src/framedPath.ts
packages/svg/src/framedText.ts
packages/svg/src/framedWrite.ts
packages/svg/src/fromKit.ts
packages/svg/src/givenPainters.ts
packages/svg/src/glyphRises.ts
packages/svg/src/glyphShifts.ts
packages/svg/src/glyphTurns.ts
packages/svg/src/gradientChain.ts
packages/svg/src/gradientStops.ts
packages/svg/src/gradients.ts
packages/svg/src/groupBox.ts
packages/svg/src/groupPaint.ts
packages/svg/src/groupPaintXml.ts
packages/svg/src/hardBreaks.ts
packages/svg/src/hiddenElement.ts
packages/svg/src/hugeStrokeBounds.bench.ts
packages/svg/src/idPrefix.ts
packages/svg/src/index.ts
packages/svg/src/internal.ts
packages/svg/src/kitInherits.ts
packages/svg/src/kitLeaf.ts
packages/svg/src/kitPaint.ts
packages/svg/src/laidLines.ts
packages/svg/src/lengthUnits.ts
packages/svg/src/lengths.ts
packages/svg/src/lowerLeaf.ts
packages/svg/src/markerAttrs.ts
packages/svg/src/markerDefs.ts
packages/svg/src/media.ts
packages/svg/src/mediaFeatures.ts
packages/svg/src/mergeMeta.ts

<!-- done: 10 findings, files read: 45 -->
