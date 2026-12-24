## CSS opacity animation on the SVG root has no imported target
- where: packages/svg/src/parse.ts:118 (readDocument)
- scenario: Import an SVG with a rectangle and a CSS keyframes animation of opacity on the root. readCssAnimations emits a track for the root id, but wrapRoot never puts that id on a node, so the fade binder cannot bind the track.
- evidence: read
- severity: medium
- fix: packages/svg/src/rootElement.ts
- size: function
- cause: root traversal bypasses element id and animation assignment
- confidence: sure

## The supports query rejects opacity inheritance that import applies
- where: packages/svg/src/properties.ts:185 (FOLLOWS_INHERIT)
- scenario: A rectangle inside a group with opacity .5 can declare opacity:inherit and ownOf reads .5 for the rectangle. The same declaration inside an @supports (opacity:inherit) guard is skipped because opacity is absent from FOLLOWS_INHERIT.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stale list of non-inherited properties supporting explicit inheritance
- confidence: sure

## A blank dash attribute cancels inherited dashes
- where: packages/svg/src/propertyLengths.ts:60 (readDashArray)
- scenario: Import a stroked path inside a group with stroke-dasharray="8 3", where the path has stroke-dasharray="". The empty presentation attribute is accepted as none, so the child renders solid instead of inheriting the valid pattern.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty value conflated with none
- confidence: likely

## Reading many metadata siblings copies the accumulated array for each child
- where: packages/svg/src/readMeta.ts:62 (collectChildElements)
- scenario: Import a document with thousands of records in one opted-in metadata namespace. Each record copies all earlier references in the same namespace, so the pass takes quadratic work even when every record has the same tag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: append via spread
- confidence: sure

## An invalid font shorthand overrides earlier valid font declarations
- where: packages/svg/src/shorthands.ts:25 (fontLonghands)
- scenario: A text element styles font-size:20px followed by font:italic italic 32px serif. CSS discards the duplicate-style shorthand. The expansion accepts both italic tokens and applies 32px and serif.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated shorthand components overwrite prior tokens
- confidence: sure

## SMIL display cannot preview an initially hidden imported shape
- where: packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)
- scenario: Parse a rectangle with display="none" and <set attributeName="display" to="inline" dur="1s"/> using keepHidden:true. The earlier ruling's premise no longer holds: readSmil emits display tracks, as smilBinder.steps.test.ts also demonstrates, and keepHidden preserves this node for drafting. During the SMIL interval the preview clears its own alpha override, but the draft stays hidden. Committing the same sample shows it.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts
- size: design
- cause: preview can only suppress drawing
- confidence: sure

## Text and images lose animations on their own transforms
- where: packages/svg/src/parseLeaf.ts:35 (parseLeaf)
- scenario: Import a visible image or text with a child animateTransform translating it from 0 to 100 over one second. The clip contains the track, but these leaf branches never call noteTransform, so the binder finds no transform record and cannot move the element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transform recording only on shape leaves
- confidence: sure

## A transform animated on use has no binder target
- where: packages/svg/src/parse.ts:216 (parseElement)
- scenario: Animate the translation of a <use id="stamp" href="#art">. readSmil creates stamp.transform.translate, but the use branch never records the animated element's transform, so its instance is static.
- evidence: read
- severity: medium
- fix: packages/svg/src/use.ts
- size: function
- cause: instance traversal bypasses animated transform recording
- confidence: sure

## Opacity animation removes the opacity of an image inside a paint server
- where: packages/svg/src/smilFades.ts:56 (faded)
- scenario: Import a rectangle with an image pattern whose image has opacity=".25", and animate the rectangle's fill-opacity from .5 to 1. The fade draft treats the paint server's intrinsic alpha as 1, so at .75 the sampled paint has opacity .75 where SVG displays .1875.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/draftFades.ts
- size: function
- cause: paint-server opacity treated as fully opaque when separating fade factors
- confidence: sure

## A text span inherits a screen-pinned stroke that SVG keeps on its parent
- where: packages/svg/src/readRuns.ts:322 (readTspanRun)
- scenario: Import a text with a stroke and vector-effect="non-scaling-stroke", a plain tspan, and a scale(2) transform. Since the span declares no stroke properties, it gets no run stroke and takes the text's screen-pinned stroke. SVG's non-inherited vector-effect leaves that span's stroke in user units, so it should scale with the text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stroke inheritance carries non-inherited vector effect
- confidence: sure

## Resetting font variant via another variant leaves small caps enabled
- where: packages/svg/src/readRuns.ts:312 (readTspanRun)
- scenario: A text with font-variant="small-caps" contains a tspan with font-variant="common-ligatures". The shorthand resets caps to normal, but its reader supplies no caps override and the span keeps the parent's small caps.
- evidence: read
- severity: low
- fix: packages/svg/src/propertyText.ts, packages/svg/src/shorthands.ts
- size: function
- cause: shorthand caps default omitted when other variants are supplied
- confidence: sure

## Root parse can throw while resolving a long chain of clip references
- where: packages/svg/src/parse.ts:99 (readDocument)
- scenario: An SVG with thousands of sibling clip definitions where each references the next can overflow collectClipPaths's recursive lookup even though the XML itself is shallow. The RangeError guard starts after that prepass, so parseSvg throws instead of returning its error result.
- evidence: read
- severity: low
- fix: packages/svg/src/readClips.ts
- size: function
- cause: recursive reference resolution outside guarded traversal
- confidence: likely

## Animating text fill opacity also fades spans with their own fill opacity
- where: packages/svg/src/smilFades.ts:46 (fadedRuns)
- scenario: Import a text that animates fill-opacity from 1 to 0 and contains a tspan with fill-opacity=".7". The span's own fill-opacity wins over inheritance in SVG, so it stays at .7. The binder multiplies the text's animated factor into every run's paint and fades the span away.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts, packages/svg/src/draftFades.ts
- size: design
- cause: run-level opacity provenance dropped
- confidence: sure

## Painter text gradients move with the painter frame even in world units
- where: packages/svg/src/painterLeaf.ts:79 (lowerCommands)
- scenario: A custom painter returns positioned text with a world-space linear gradient in its resolved runs. Put the painter on a rotated node or inside a transformed draw group. SVG wraps the text in that transform but writes the original gradient coordinates inside it, so the gradient turns along with the text. The same gradient on a path command is taken back through the frame by paintIn and stays in document space.
- evidence: read
- severity: medium
- fix: packages/svg/src/commandLeaves.ts
- size: function
- cause: text paint bypasses document-space conversion
- confidence: sure

## Corner metadata can replace edited geometry with the old outline
- where: packages/svg/src/sceneMetaCorners.ts:75 (pathWithCorners)
- scenario: Save a path with editable corners, then edit its SVG d in another editor, moving an interior vertex while leaving the overall bounding box unchanged. Reopening in weasel reinstates the old vertex from corner-anchors, since only the width and height are checked before replacing the edited geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounding dimensions used as a geometry match
- confidence: sure

## A nested SVG with an animated singular transform cannot grow its paths back
- where: packages/svg/src/parse.ts:242 (parseElement)
- scenario: Import a nested svg starting at scale(0) whose animateTransform takes it to scale(1), containing a rectangle. The nested viewport bakes the singular matrix into its rectangle without entering withinGroup, so the child does not retain the geometry needed to grow. An ordinary g uses withinGroup for this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested viewport bypasses singular animation scope
- confidence: sure

## SVG text serialization ignores a marker reset on a replacement run stroke
- where: packages/svg/src/serializeText.ts:224 (strokeResets)
- scenario: Export a text node with a marker-bearing stroke and a run replacing it with a stroke that has no markers. The tspan omits marker-start, marker-mid and marker-end, so importing that SVG picks the node's marker references up on the replacement run through CSS inheritance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stroke resets omit marker properties
- confidence: sure

## A translated shape leaves its user-space mesh gradient behind
- where: packages/svg/src/paintThroughMatrix.ts:71 (fillThroughMatrix)
- scenario: Reopen a weasel SVG with a world-unit mesh gradient after wrapping its path in translate(100 0). The importer bakes the translation into the path but leaves the mesh patch points at their old coordinates, so the paint and geometry no longer line up.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mesh gradient omitted from coordinate mapping
- confidence: sure

## Stylesheet-only animation silently leaves outlined strokes behind
- where: packages/svg/src/serialize.ts:198 (nodeXml)
- scenario: Serialize an identified path with a nib stroke and a decorate.style rule that animates the path's opacity by its id. The id goes on the source path and the visible stroke is a sibling. The path fades without its stroke, and the split-element warning only runs for attrsOf or childrenOf decoration.
- evidence: read
- severity: medium
- fix: packages/svg/src/strokeOutlineSvg.ts
- size: design
- cause: one SVG id names only the first sibling of a drawn node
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

<!-- done: 19 findings, files read: 47 -->
