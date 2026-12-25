## Unboxed groups with copies lose their paint on the copied branch
- where: packages/svg/src/fromKit.ts:206 (svgNodesFromKit)
- scenario: Export an ordinary group with a red fill, an inheriting child, and one translated copy. The original content group gets the red fill, while the copy wraps fresh content with no paint. Its child is emitted as inheriting in both branches, so the copy falls back to the surrounding SVG fill.
- evidence: read
- severity: medium
- fix: packages/svg/src/fromKit.ts
- size: function
- cause: paint attached inside only the original branch
- confidence: sure

## Framed text drops the opacity of its text element
- where: packages/svg/src/draftWalk.ts:126 (visitFramedText)
- scenario: Reimport an exported framed label after setting opacity="0.5" on its inner text element. The group is still recognized as framed text. The glyphs come back fully opaque because this branch calls leafDraft directly with only the outer opacity. The background should stay opaque while the glyphs fade.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftWalk.ts
- size: function
- cause: leaf bypasses opacity walk
- confidence: sure

## Framed text drops opacity animation bindings
- where: packages/svg/src/draftWalk.ts:131 (visitFramedText)
- scenario: Add an opacity animation to the ancestor of a framed label and import its animation clip and drafts. Ordinary leaves under that ancestor carry the fade source and unfaded data. The framed label's pushLeaf call supplies no unfaded data, so the animation cannot update its paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftWalk.ts
- size: function
- cause: missing unfaded draft callback
- confidence: sure

## Live effects can be created with sources that the same import discards
- where: packages/svg/src/draftSpecs.ts:57 (svgDraftSpecs)
- scenario: Import two effect groups with registered derivations. The second names a path inside the first group's serialized fallback as its source. Every mark starts in readable, including that path, even though opening the first effect live discards its fallback. The second opens live with a missing dependency instead of retaining its own fallback.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftSpecs.ts
- size: function
- cause: readability computed before fallback pruning
- confidence: sure

## A root viewport sized in inline CSS gives percentage geometry the wrong base
- where: packages/svg/src/lengths.ts:94 (outerSide)
- scenario: Parse an SVG with width="100" height="100", style="width:200px", no viewBox, and a rectangle width="50%". The viewport reader uses the width attribute and resolves the rectangle to 50, while its CSS viewport is 200 and the rectangle should be 100. Media evaluation also reads the attribute width.
- evidence: read
- severity: medium
- fix: packages/svg/src/lengths.ts, packages/svg/src/media.ts
- size: function
- cause: root dimensions bypass the inline cascade
- confidence: sure

## Glyph spacing conversion applies moves for nonexistent glyphs
- where: packages/svg/src/glyphShifts.ts:182 (placeRun)
- scenario: Import <text><tspan dx="0 20">A</tspan><tspan>B</tspan></text>. The first span owns only A, so its second dx value should be unused. The unmerged span hands both values to placeRun, which stores the extra 20 as letter spacing on A and moves B.
- evidence: read
- severity: medium
- fix: packages/svg/src/glyphShifts.ts
- size: function
- cause: span dx list not clipped to glyph count
- confidence: likely

## Merging metadata can reverse the added document's cross-namespace order
- where: packages/svg/src/mergeMeta.ts:31 (mergeMeta)
- scenario: Merge parsed metadata whose original child order is p:first, q:first with added metadata ordered q:second, p:second. Each bag stores its cross-prefix order on its first child's prefix. While merging the p bucket, refsOf synthesizes a reference to p:second even though the added q bucket already lists it after q:second. XML serialization emits p:second early from the merged p list and suppresses its later reference.
- evidence: read
- severity: low
- fix: packages/svg/src/mergeMeta.ts
- size: function
- cause: fallback references duplicate cross-prefix references
- confidence: sure

## Standard dynamic range matches a boolean HDR query
- where: packages/svg/src/mediaFeatures.ts:22 (dynamicRange)
- scenario: Evaluate @media (dynamic-range) for the default standard-range environment. The boolean evaluator treats a discrete value as on unless it equals off, and dynamicRange defines no off value. HDR-only styling therefore activates on standard-range output. The shared video-dynamic-range entry has the same problem.
- evidence: read
- severity: low
- fix: packages/svg/src/mediaFeatures.ts
- size: line
- cause: missing standard-range false value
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

<!-- done: 8 findings, files read: 45 -->
