## A paint server can resolve through an earlier element with the same ID
- where: packages/svg/src/elements.ts:28 (collectElementsByTag)
- scenario: Merge an SVG containing a shape with id="accent" and a later gradient with id="accent". A fill="url(#accent)" resolves to the later gradient during import, although the first element owns the fragment and cannot serve as a gradient.
- evidence: read
- severity: low
- size: function
- cause: tag filtering happens before first-ID selection
- confidence: sure

## A live effect can depend on a leaf discarded by another live effect
- where: packages/svg/src/draftSpecs.ts:57 (svgDraftSpecs)
- scenario: A document names a path inside effect A's fallback group as an input to effect B. When A opens live, its fallback path is discarded, but B still opens live because the discarded leaf remains in the readable set. B should retain its saved geometry when its input will be absent.
- evidence: read
- severity: low
- size: design
- cause: source availability is computed before pruning fallback subtrees
- confidence: sure

## A group's copies can lose its inherited solid paint on export
- where: packages/svg/src/fromKit.ts:206 (svgNodesFromKit)
- scenario: Export a group with a red fill, no background or border, and copiesFromPose, containing a path with fill set to inherit. The authored child inherits red from the original content group. Its copies sit in sibling groups without that paint and their paths omit the fill, so they render black.
- evidence: read
- severity: medium
- size: function
- cause: the group's paint is attached to only the authored branch
- confidence: sure

## Cropped path metadata overrides an edited CSS path
- where: packages/svg/src/lowerLeaf.ts:113 (shapeGeometry)
- scenario: Export a path whose shaft the writer cuts back for an arrowhead, then change its geometry with style="d: path('M 0 0 L 30 20')". The original d attribute still passes the cut stamp, so import reads the old authored shaft instead of the stylesheet geometry.
- evidence: read
- severity: medium
- size: function
- cause: cut-stamp validation ignores the cascaded path
- confidence: sure

## Percent geometry and media queries use different default viewport sizes
- where: packages/svg/src/lengths.ts:43 (viewportFrom)
- scenario: Parse a standalone SVG with no size or viewBox, a rect width="50%", and a stylesheet rule gated by (min-width: 300px). The rule matches the default 300px width, but the rectangle's percentage cannot resolve and falls back to zero, dropping the rectangle instead of drawing it 150 units wide.
- evidence: read
- severity: medium
- fix: packages/svg/src/media.ts
- size: function
- cause: replaced-element defaults are applied only to the media environment
- confidence: sure

## Framed text loses its own opacity on import
- where: packages/svg/src/draftWalk.ts:126 (visitFramedText)
- scenario: Edit an exported text frame so its text has opacity=".4" while its background stays opaque. The importer passes only the enclosing group's opacity to leafDraft and restores fully opaque glyphs. The frame's own box path opacity is likewise skipped.
- evidence: read
- severity: medium
- size: function
- cause: the collapsing walk bypasses child opacity handling
- confidence: sure

## An edited framed text group can discard unrelated artwork
- where: packages/svg/src/framedText.ts:33 (framedTextParts)
- scenario: Add a group of icons before the inner box-and-text group of a marked text frame, or replace the contents of an existing shadow group with icons. The reader classifies any first group as a shadow and drops the icons when it collapses the frame.
- evidence: read
- severity: medium
- size: function
- cause: shadow detection checks only child kinds
- confidence: sure

## An animated group fade skips framed text
- where: packages/svg/src/draftWalk.ts:131 (visitFramedText)
- scenario: Put a marked text frame and an ordinary path inside a group with an animated opacity. Both drafts open at the group's initial opacity, but the path follows the animation and the framed text stays at its initial opacity because the collapsed draft has no fade binding.
- evidence: read
- severity: medium
- size: function
- cause: framed-text lowering supplies no unfaded draft to the leaf pusher
- confidence: sure

## Rotated framed text can import with its box dimensions swapped
- where: packages/svg/src/draftWalk.ts:127 (visitFramedText)
- scenario: Export a 100 by 40 text box with a background at a quarter turn and import the SVG. The background path is baked into its rotated coordinates. boxContentIn only takes a box back through a pose with a linear transform, so the draft uses the rotated 40 by 100 bounds while retaining the text's quarter-turn rotation. The background and text layout should use the original 100 by 40 box in that rotation.
- evidence: read
- severity: medium
- fix: packages/svg/src/framedPath.ts
- size: function
- cause: framed text uses world bounds as local dimensions for a rotation-only pose
- confidence: sure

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

<!-- done: 9 findings, files read: 45 -->
