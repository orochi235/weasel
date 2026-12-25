## Text frames drop the text element's own opacity
- where: packages/svg/src/draftWalk.ts:126 (visitFramedText)
- scenario: A marked text frame with an opaque box and a text child with opacity=".5" lowers the text at the outer group's opacity, so the text becomes opaque while its background correctly stays opaque.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: special traversal bypasses the child's opacity multiplication
- confidence: sure

## A live effect can reference a fallback leaf that import discards
- where: packages/svg/src/draftSpecs.ts:58 (svgDraftSpecs)
- scenario: A later effect names a path inside an earlier live effect's SVG fallback group. With path effects enabled, the fallback path is skipped, but its id was preloaded into readable, so the later effect opens live with a missing source instead of keeping its fallback paths.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: source eligibility ignores skipped descendants
- confidence: sure

## Copied groups lose inherited paint in the copies
- where: packages/svg/src/fromKit.ts:206 (svgNodesFromKit)
- scenario: Export a group with a red fill and a child path whose fill is inherit, with copiesFromPose returning a translation. The original path inherits red, but the translated path omits its own fill under a sibling with no group paint and renders black.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: group paint is attached inside the wrapper on the original branch only
- confidence: sure

## Inline root dimensions fail to size percentage geometry
- where: packages/svg/src/lengths.ts:94 (outerSide)
- scenario: Parse an outer SVG with style="width:200px;height:100px" and no viewBox or width and height attributes. A rectangle with width="50%" has no width in viewportOf and falls back to 50 user units instead of 100. An equivalent width presentation attribute resolves to 100.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: root sizing reads raw attributes only
- confidence: sure

## Absolute tspan positions use the source font size inside a use
- where: packages/svg/src/glyphShifts.ts:272 (foldTextPositions)
- scenario: A use sets font-size="30" on referenced text laid out with a loaded face. In a single line such as A<tspan x="2em">B</tspan>, the position fold resolves the tspan's x against its definition ancestry, which defaults to 16, and places B at 32 instead of 60.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: merged positioning reads omit the instance font size
- confidence: sure

## Percent-escaped references can pick the wrong gradient
- where: packages/svg/src/fragment.ts:15 (atFragment)
- scenario: A gradient has href="#brand%2Dblue" and the document defines both brand-blue and brand%2Dblue. URL fragment decoding identifies brand-blue, but the raw-first lookup picks brand%2Dblue when both exist.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: raw id takes precedence over the decoded fragment
- confidence: sure

## Zero-height media viewports compare as both below and above a finite aspect ratio
- where: packages/svg/src/media.ts:171 (close)
- scenario: A root SVG with width="200" and height="0" yields an infinite aspect ratio. Both (max-aspect-ratio: 1/1) and (aspect-ratio: 1/1) match because the tolerance compares Infinity to Infinity, although the aspect ratio is above 1.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: approximate equality treats finite and infinite values as equal
- confidence: sure

## A shadowed text frame drops opacity on its inner frame group
- where: packages/svg/src/draftWalk.ts:127 (visitFramedText)
- scenario: In an exported shadowed text frame, set opacity=".5" on the second group containing the box and text. The import recognizes the shadow wrapper but lowers its box and text at the outer group's opacity, so both render at full strength.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: frame flattening skips the inner group's opacity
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
