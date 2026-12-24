## CSS support queries reject explicit opacity inheritance the parser implements
- where: packages/svg/src/properties.ts:185 (isDeclarationHonored)
- scenario: A rectangle in a group with opacity .5 can explicitly inherit opacity, which ownRaw follows to the group. An equivalent declaration placed inside @supports (opacity: inherit) is skipped because opacity is absent from FOLLOWS_INHERIT.
- evidence: read
- severity: medium
- size: line
- cause: stale list of properties honoring inherit
- confidence: sure

## Font shorthand changes quoted family names containing repeated spaces
- where: packages/svg/src/shorthands.ts:20 (fontLonghands)
- scenario: A caller registers a font named "My  Font" and imports text using font: 18px "My  Font". Global whitespace replacement changes the quoted name to "My Font", so the text uses another face. The equivalent font-family longhand retains both spaces.
- evidence: read
- severity: low
- size: function
- cause: whitespace normalization inside quoted tokens
- confidence: sure

## Large metadata sibling lists take quadratic work to import
- where: packages/svg/src/readMeta.ts:62 (collectChildElements)
- scenario: Import a namespaced metadata list with several thousand entries, such as a document's feature records. Each addition copies the accumulated reference list for its prefix even though that list is private, making import time grow quadratically.
- evidence: read
- severity: low
- size: line
- cause: copying accumulated order on every append
- confidence: sure


## Text and image transform tracks have no binding record
- where: packages/svg/src/parseLeaf.ts:34 (parseLeaf)
- scenario: Import a text label or bitmap with a child animateTransform translating it 20 units. The clip contains the track, but the text and image paths never call noteTransform and the binder returns no target. The label or bitmap stays in place.
- evidence: read
- severity: medium
- size: function
- cause: transform provenance recorded only for shape leaves
- confidence: sure

## A leaf's clip stays behind when SMIL translates the leaf
- where: packages/svg/src/parse.ts:253 (parseElement)
- scenario: Import a rectangle clipped to its left half with an animateTransform translating it right by its width. SVG moves the clip with the rectangle. Import wraps the clip in a separate draft and puts the source id on the leaf; the binder starts at that leaf and only walks down, so the rectangle moves out of its stationary clip.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/smilBinder.ts
- size: design
- cause: transform binding excludes the private clip wrapper
- confidence: sure

## Inline SVG decoration can crop content outside its resting view box
- where: packages/svg/src/serialize.ts:66 (serializeSvg)
- scenario: Serialize a rectangle with a translate animation supplied by decorate.childrenOf and omit viewBox. The writer fits the root to the resting rectangle, so the rectangle is clipped as it moves past that box. The same issue occurs if the documented decorate.attrsOf supplies a static translate that moves all the ink outside the measured bounds.
- evidence: read
- severity: medium
- size: design
- cause: bounds measured before decoration
- confidence: likely

## An alias for the built-in scene namespace hides scene metadata from its readers
- where: packages/svg/src/parse.ts:89 (readDocument)
- scenario: Import a saved scene with options.namespaces containing scene mapped to urn:weasel-js:scene. The URI index points at scene instead of wzs. The built-in readers look under wzs, so page definitions, locks and other scene metadata disappear when reopening.
- evidence: read
- severity: medium
- size: function
- cause: user alias replaces canonical namespace mapping
- confidence: sure

## Text round-trip adds namespaced metadata to the visible label
- where: packages/svg/src/readRuns.ts:96 (readRuns)
- scenario: Serialize a text node reading "Hello" with a declared custom namespace and a metadata child containing "Source note". The serializer appends that metadata after the text. Import stores the child in node.meta and also flattens the child's text into the text runs, yielding "HelloSource note".
- evidence: read
- severity: medium
- size: function
- cause: metadata element included in text flattening
- confidence: sure

## Cropped image fast path discards edits to the image rectangle
- where: packages/svg/src/readImage.ts:94 (parseCroppedImage)
- scenario: Export a cropped bitmap and edit the inner image's width from 1 to .5 in the SVG. The browser displays a narrower picture inside the viewport, but reopening reconstructs the original unit-square picture because the recognizer validates the inner transform and ignores its x, y, width and height.
- evidence: read
- severity: medium
- size: function
- cause: incomplete cropped image recognition gate
- confidence: sure

## Mesh paint stays behind when its shape's transform is baked
- where: packages/svg/src/paintThroughMatrix.ts:73 (fillThroughMatrix)
- scenario: Import a group translated by 100 units containing a shape with a user-space mesh gradient. The path moves, but the mesh falls through the paint mapping unchanged and its patch points remain at their original coordinates. Translating the containing element should move both.
- evidence: read
- severity: medium
- size: function
- cause: mesh patch coordinates omitted from affine mapping
- confidence: sure

## Animated fill opacity also overrides explicit tspan fill opacity
- where: packages/svg/src/smilFades.ts:62 (faded)
- scenario: Animate fill-opacity on a text element with a tspan that explicitly sets fill-opacity="1". The tspan should keep that opacity while the other glyphs fade. fadedRuns multiplies all explicit run fills by the same animated factor, so the tspan fades too.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts, packages/svg/src/smilFades.ts
- size: design
- cause: run paint provenance lost before fade binding
- confidence: sure

## A non-scaling stroke makes the view box omit its correctly scaled marker
- where: packages/svg/src/serializeBounds.ts:46 (leafBox)
- scenario: Export a path with a non-scaling stroke and a numeric marker size under a scaled group. The marker definition uses user-space units and therefore scales with the group. Bounds first transform the path and then reuse the original numeric marker size in root space, so a large marker can be cropped by the inferred view box.
- evidence: read
- severity: medium
- size: function
- cause: screen stroke bounds also treat world marker sizes as screen sizes
- confidence: likely

## A use element's own transform animation never reaches its instance
- where: packages/svg/src/parse.ts:216 (parseElement)
- scenario: Import a visible use of a symbol with an animateTransform attached to the use element. The clip names the use id, but this branch never records its transform or ensures an instance wrapper bearing that id. The binder cannot resolve the animation, so the instance stays in its resting pose.
- evidence: read
- severity: medium
- size: function
- cause: use lowering drops animated instance identity and transform provenance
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

<!-- done: 13 findings, files read: 47 -->
