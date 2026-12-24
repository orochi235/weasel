## Spline animation without splines silently becomes linear
- where: packages/svg/src/smil.ts:88 (passKeys)
- scenario: Import an opacity animation with values="0;1" and calcMode="spline" but no keySplines. It plays as a linear fade because splines is undefined and neither validation nor easing assignment runs. The spline declaration needs a control tuple for each segment and should be rejected with the same warning used for a mismatched tuple count.
- evidence: read
- severity: low
- size: line
- cause: validation gated on keySplines presence
- confidence: sure

## A nested viewport can reuse a gradient resolved for the outer viewport
- where: packages/svg/src/parse.ts:241 (parseElement)
- scenario: Import a 200-by-200 SVG with a group declaring a userSpaceOnUse fill gradient with x2="100%". Nest a 50-by-50 SVG at x=0, y=0 in the group with a rect inheriting the fill. The identity offset lets contentPaintFrom preserve the inheritance flag even though gradientsWithin resolves the child ramp against the nested viewport. A consumer honoring that flag takes the group's outer ramp in place of the child's resolved ramp.
- evidence: read
- severity: medium
- size: line
- cause: viewport gradient table applied after collecting inherited paint
- confidence: likely

## Polygon points accept a decimal point as an implicit coordinate separator
- where: packages/svg/src/shapes.ts:113 (parsePoints)
- scenario: Import points="0,0 10,0 10.5.5 0,10". After reading 10.5 the parser reads .5 immediately as the second coordinate, yielding a four-vertex polygon. The malformed third pair has no separator and should end the list after the second pair.
- evidence: read
- severity: low
- size: line
- cause: unrestricted adjacency between numeric tokens
- confidence: sure

## Import copies the full preceding metadata list for each sibling
- where: packages/svg/src/readMeta.ts:62 (collectChildElements)
- scenario: Reopen a generated SVG carrying thousands of direct sibling metadata records in one configured namespace. Each child copies the accumulated array for that prefix before appending its reference, producing quadratic work and allocation during a synchronous parse. Appending to the existing array preserves the same order with linear work.
- evidence: read
- severity: medium
- size: line
- cause: repeated copying of a growing array
- confidence: sure

## Support queries reject explicit inheritance that the importer implements
- where: packages/svg/src/properties.ts:203 (isDeclarationHonored)
- scenario: Wrap a declaration in @supports (opacity: inherit). An unconditional opacity: inherit on an SVG rect directly inside a group with opacity=".5" reads the group's .5 via ownOf and ownRaw. The support condition rejects the same value because opacity is non-inherited by default and absent from FOLLOWS_INHERIT.
- evidence: read
- severity: low
- size: line
- cause: stale allowlist for explicit inheritance
- confidence: sure

## Export prefixes geometry IDs but leaves metadata IDs shared
- where: packages/svg/src/serializeOptions.ts:72 (SerializeOptions.idPrefix)
- scenario: Inline two SVG exports of a paged document with different idPrefix values as documented. Both carry the same wzs:page id because serializeSvg writes document metadata unscoped, producing duplicate IDs despite the option's promise to begin every written ID.
- evidence: read
- severity: low
- fix: packages/svg/src/serializeOptions.ts, packages/svg/src/serialize.ts, packages/svg/src/metaXml.ts
- size: design
- cause: scoping excludes metadata
- confidence: sure

## An animated shape moves out from under its own clip
- where: packages/svg/src/smilBinder.ts:139 (transformOf)
- scenario: Import a rect with a user-space clip path and an animateTransform translating the rect by 100 units. The parser gives the rect's ID to the inner leaf of its anonymous clip wrapper. The binder starts its walk at that leaf, so the rect translates but the wrapper's clip remains stationary and can hide it completely. SVG translates the rect and its clip together.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts, packages/svg/src/parse.ts, packages/svg/src/readClips.ts
- size: design
- cause: animated element identity excludes synthetic clip wrapper
- confidence: sure

## Corner metadata can undo an external path edit
- where: packages/svg/src/sceneMetaCorners.ts:72 (pathWithCorners)
- scenario: Export an editable rounded polygon with a vertex halfway along one side. In an SVG editor move that vertex inward while leaving the four extremal edges and the private metadata alone. On reimport the width and height still match, so the old anchors and corners replace the edited path. The visible edit should survive when the saved corner description no longer matches the drawing.
- evidence: read
- severity: medium
- size: function
- cause: geometry validity checked only by bounds
- confidence: sure

## A valid font family containing repeated spaces changes in the shorthand
- where: packages/svg/src/shorthands.ts:20 (fontLonghands)
- scenario: A stylesheet supplies an @font-face named "Workshop  Sans" and a text rule font: italic 16px "Workshop  Sans". Global whitespace replacement collapses the two spaces inside the quoted family, so the parsed font-family names "Workshop Sans" instead of the supplied face.
- evidence: read
- severity: low
- size: line
- cause: whitespace normalization also rewrites quoted tokens
- confidence: sure

## Image pattern visibility misses styles inherited from definitions ancestors
- where: packages/svg/src/patterns.ts:183 (pictureOpacity)
- scenario: Put an image-backed pattern in a defs element with visibility="hidden" and reference it from a visible rect. The pattern picture inherits hidden from defs in SVG. pictureOpacity starts its cascade at the pattern with an empty parent style, so it imports the picture as visible unless the pattern repeats the declaration.
- evidence: read
- severity: low
- size: line
- cause: pattern image cascade starts below its ancestors
- confidence: likely

## Files read

packages/svg/src/outlinedStroke.ts
packages/svg/src/own.ts
packages/svg/src/paintServers.ts
packages/svg/src/paintThroughMatrix.ts
packages/svg/src/painterLeaf.ts
packages/svg/src/parse.ts
packages/svg/src/parseLeaf.ts
packages/svg/src/patterns.ts
packages/svg/src/pbt.fixture.ts
packages/svg/src/placeBox.ts
packages/svg/src/prettyXml.ts
packages/svg/src/properties.ts
packages/svg/src/propertyLengths.ts
packages/svg/src/propertyPaint.ts
packages/svg/src/propertyText.ts
packages/svg/src/readClips.ts
packages/svg/src/readGradients.ts
packages/svg/src/readImage.ts
packages/svg/src/readMarkers.ts
packages/svg/src/readMeta.ts
packages/svg/src/readPaint.ts
packages/svg/src/readRuns.ts
packages/svg/src/readText.ts
packages/svg/src/regionSvg.ts
packages/svg/src/regionSvgNodes.ts
packages/svg/src/resolvedDashes.ts
packages/svg/src/rootElement.ts
packages/svg/src/sceneMeta.ts
packages/svg/src/sceneMetaCorners.ts
packages/svg/src/sceneMetaEffect.ts
packages/svg/src/sceneMetaFields.ts
packages/svg/src/sceneMetaNode.ts
packages/svg/src/sceneMetaPages.ts
packages/svg/src/sceneSvgWalk.ts
packages/svg/src/seatCut.ts
packages/svg/src/seatedHeads.ts
packages/svg/src/serialize.ts
packages/svg/src/serializeBounds.ts
packages/svg/src/serializeOptions.ts
packages/svg/src/serializeText.ts
packages/svg/src/shapes.ts
packages/svg/src/shorthands.ts
packages/svg/src/smil.ts
packages/svg/src/smilBinder.ts
packages/svg/src/smilDisplay.ts
packages/svg/src/smilElement.ts
packages/svg/src/smilFades.ts

<!-- done: 10 findings, files read: 47 -->
