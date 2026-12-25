## Unpainted groups with copies lose inherited paint in the copies
- where: packages/svg/src/fromKit.ts:206 (svgNodesFromKit)
- scenario: Export a group with a red fill, a child path using INHERIT, and a translated copy of its children. The authored content's group gets the red fill, but the copied content is a sibling of that group. The copied path is still marked as inheriting, so its explicit fill is stripped and it renders black at the root.
- evidence: read
- severity: medium
- size: line
- cause: Paint is attached inside the wrapper shared with the copies
- confidence: sure

## Combined horizontal position lists use the definition font size for tspan lengths inside a use instance
- where: packages/svg/src/glyphShifts.ts:272 (foldTextPositions)
- scenario: Import a reusable text element with a multi-value x list and a tspan with dx="1em", instantiated by a use that supplies a different font-size. The text list uses the instance font size, but the tspan list is reread without the effective size when folding the two lists. The tspan moves by the wrong number of user units.
- evidence: read
- severity: medium
- size: function
- cause: Position-list folding loses the tspan's computed font size
- confidence: likely

## CSS-sized root viewports cannot resolve percentage geometry
- where: packages/svg/src/lengths.ts:95 (outerSide)
- scenario: Parse an SVG with style="width:200px;height:100px", no viewBox, and a child rect with width="50%" and height="50%". Root sizing reads only XML attributes, so percentage geometry falls back to 50 by 50 user units instead of resolving to 100 by 50.
- evidence: read
- severity: medium
- size: function
- cause: Root viewport lookup bypasses geometry declarations
- confidence: sure

## A live path effect can reference a draft skipped during import
- where: packages/svg/src/draftSpecs.ts:57 (svgDraftSpecs)
- scenario: Pass drafts for a live effect A with a fallback path child P, followed by effect B that names P as a source. A opens live and P is skipped. P remains in the precomputed readable set, so B opens live with a nonexistent source instead of keeping its fallback drawing.
- evidence: read
- severity: medium
- size: function
- cause: Source eligibility is based on draft kind before pruning
- confidence: sure

## Framed text recovery ignores the inner group's opacity
- where: packages/svg/src/draftWalk.ts:124 (visitFramedText)
- scenario: Take a shadowed framed text export and set opacity="0.5" on the inner group holding the box and text. The edited group still passes framedTextParts and becomes one text draft, but the inner group's opacity is never visited, leaving its formerly translucent box and glyphs opaque.
- evidence: read
- severity: low
- size: function
- cause: Frame recovery skips the inner group's fade
- confidence: sure

## Marker reference offsets treat absolute length units as raw numbers
- where: packages/svg/src/markerAttrs.ts:18 (markerRef)
- scenario: Import a marker with refX="1cm". The reference reader consumes only the numeric prefix, placing the anchor at 1 user unit instead of the converted length. The same marker can use markerWidth="1cm", which is converted by the shared length reader.
- evidence: read
- severity: low
- fix: packages/svg/src/readMarkers.ts
- size: function
- cause: Reference lengths bypass unit conversion
- confidence: sure

## Percent-escaped fragment URLs can resolve to a literal percent-spelled ID
- where: packages/svg/src/fragment.ts:16 (atFragment)
- scenario: An SVG defines one gradient with id="warm" and another with id="w%61rm". A reference to url(#w%61rm) uses the literal percent-spelled ID even though the URL fragment decodes to warm. A reference to the literal percent-spelled ID can be written with an escaped percent.
- evidence: read
- severity: low
- size: line
- cause: Literal lookup precedes URL fragment decoding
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

<!-- done: 7 findings, files read: 45 -->
