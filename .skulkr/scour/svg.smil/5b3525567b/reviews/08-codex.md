## An imported display animation cannot reveal its initially hidden target in preview
- where: packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)
- scenario: Parse a rect with display="none" and a child <set attributeName="display" to="inline" begin="1s" dur="1s"/> with keepHidden enabled. The earlier ruling's premise no longer holds: smilKind now recognizes display, attributeReader parses inline as 1, readSmil emits the track, and draftLeaf preserves the rect as a hidden mark. Playing the clip during the set only clears the zero-alpha override, leaving the mark hidden. Committing that same value calls setHidden(false).
- evidence: read
- severity: medium
- size: design
- cause: preview visibility is only a zero-alpha override
- confidence: sure

## An animated use of a multi-shape symbol loses the instance ID
- where: packages/svg/src/parse.ts:224 (parseElement)
- scenario: Reference a symbol containing two paths with <use id="instance"> and apply a child <animateTransform> to the use. When the use has no static opacity, clip, or metadata, parseElement returns both paths and readChild assigns the ID only for a single result. The clip has an instance.transform track, but the binder cannot find an instance draft. The two paths should move together.
- evidence: read
- severity: medium
- fix: packages/svg/src/use.ts
- size: function
- cause: flattening an instance removes its animation target
- confidence: sure

## A conditional shape can cut a clip even when its language condition fails
- where: packages/svg/src/readClips.ts:91 (rendersInClip)
- scenario: Give a clipPath one rect with systemLanguage="zz" in an English environment. The normal scene walk passes over the same rect, but rendersInClip checks only display and visibility. A clipped image then shows through the rect instead of being fully clipped by the empty definition.
- evidence: read
- severity: low
- size: line
- cause: clip traversal bypasses conditional processing
- confidence: sure

## Imported marker geometry escapes its default viewport clip
- where: packages/svg/src/readMarkers.ts:182 (drawnMarkerFrom)
- scenario: Import an arrow marker with markerWidth="3", markerHeight="3", and a path extending beyond its 3-by-3 viewport. With the default hidden overflow, SVG clips the excess. The importer uses the dimensions for scale and joins the complete paths, so the excess draws in the canvas and survives re-export with visible overflow.
- evidence: read
- severity: medium
- size: function
- cause: marker viewport scale is applied without its clip
- confidence: sure

## Forcing a one-value paced animation to discrete makes ignored keyTimes reject it
- where: packages/svg/src/smil.ts:65 (passKeys)
- scenario: Import an opacity animation with calcMode="paced", values="0.5", and keyTimes="0;1" left by an editor after reducing the value list. Paced mode ignores keyTimes, so it should hold 0.5 during the interval. The importer forces discrete first and rejects the animation because the two times do not match the one value.
- evidence: read
- severity: low
- size: line
- cause: keyTimes applicability tested after mode coercion
- confidence: sure

## Pretty printing can insert spaces into prefixed SVG text
- where: packages/svg/src/prettyXml.ts:55 (prettyXml)
- scenario: A caller supplies raw decoration children containing an SVG-prefixed text element with its text wholly in two tspans. The unprefixed text special case does not match and the parent has no direct character data yet. Pretty output inserts whitespace between the spans, which can render as a space between words that were adjacent in compact output.
- evidence: read
- severity: low
- size: line
- cause: text detection compares qualified names literally
- confidence: sure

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

<!-- done: 6 findings, files read: 47 -->
