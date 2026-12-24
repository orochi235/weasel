## Text and image transform animations have no binder record
- where: packages/svg/src/parseLeaf.ts:30 (parseLeaf)
- scenario: Import a text or bare image with an animateTransform child and play the resulting clip using svgClipBinder. The clip names the transform track, but these two parsing branches never call noteTransform. The binder gets no record and leaves the pose static.
- evidence: read
- severity: medium
- size: function
- cause: transform recording is confined to shape leaves
- confidence: sure

## The default parser drops elements that a display animation would reveal
- where: packages/svg/src/parse.ts:165 (readChild)
- scenario: A rect starts at display="none" and contains a set to display="inline" beginning at 1s. Import with default options. A display track is produced, but no rect reaches the drafts and the track cannot bind. The initially hidden rect should remain available for playback.
- evidence: read
- severity: medium
- size: line
- cause: static hidden filtering ignores animated display targets
- confidence: sure

## Showing a display track cannot reveal an initially hidden scene node
- where: packages/svg/src/smilDisplay.ts:21 (createDisplayTarget)
- scenario: Import a rect with keepHidden enabled, preserve its hidden flag in the scene, then play a display track that shows it. The active sample of 1 merely clears the zero-alpha override and the scene still suppresses the committed hidden rect. Playback should reveal it for the active interval and restore the committed state afterward.
- evidence: read
- severity: medium
- size: design
- cause: preview can suppress rendering but cannot override committed hiding
- confidence: sure

## Static corner metadata can revert an external edit to the visible path
- where: packages/svg/src/sceneMetaCorners.ts:56 (pathWithCorners)
- scenario: Export a rounded polygon with editable corners, then move a non-extremal anchor in the visible d while leaving the private metadata alone. If its bounds stay the same, reopening restores the old anchor from metadata and discards the visible edit. Stale corner metadata should be ignored.
- evidence: read
- severity: medium
- size: function
- cause: bounds alone stand in for geometry equivalence
- confidence: sure

## A run with its own solid stroke can inherit a dash phase after round-trip
- where: packages/svg/src/serializeText.ts:232 (strokeResets)
- scenario: The text stroke has dash [8,4] and dashOffset 3. One run has its own solid stroke without a dash offset. Export and re-import. The tspan writes stroke-dasharray="none" but inherits offset 3, which the reader stores on the run. Editing that run to use dashes now begins at an offset it never had.
- evidence: read
- severity: low
- size: line
- cause: dash array and dash offset resets are mutually exclusive
- confidence: sure

## A nested small-caps override survives a font-variant reset
- where: packages/svg/src/propertyText.ts:130 (readFontVariant)
- scenario: A small-caps text contains a tspan with style="font-variant:none". CSS resets the caps variant to normal, but the reader returns undefined and the run keeps the surrounding small caps.
- evidence: read
- severity: medium
- size: line
- cause: font-variant none yields no caps reset
- confidence: sure

## Invalid font shorthand can override an earlier valid font
- where: packages/svg/src/shorthands.ts:18 (fontLonghands)
- scenario: A text has style="font: italic 18px serif; font: italic oblique 24px monospace". CSS discards the second shorthand because it specifies font-style twice. The expansion accepts it, takes the last style token, and overrides the size and family too.
- evidence: read
- severity: low
- size: function
- cause: duplicate shorthand components overwrite each other
- confidence: sure

## Explicit opacity inheritance is applied by parsing and rejected by @supports
- where: packages/svg/src/properties.ts:203 (isDeclarationHonored)
- scenario: A child with opacity:inherit under a group with opacity:0.5 takes the group's opacity through ownOf. A stylesheet rule that uses the same declaration in its @supports condition fails that condition, so the identical declaration never runs.
- evidence: read
- severity: low
- size: line
- cause: explicit inheritance support list omits opacity
- confidence: sure

## Unknown stroke color functions import as black outlines
- where: packages/svg/src/readPaint.ts:32 (readPaint)
- scenario: An external SVG uses stroke="color-mix(in srgb, red, blue)" on a shape. The cascade deliberately keeps an unknown color function, but the paint reader warns and substitutes black for both fill and stroke. The initial stroke is none, so the fallback manufactures an outline.
- evidence: read
- severity: low
- size: line
- cause: fill's initial paint is reused as the stroke fallback
- confidence: sure

## Transforms animated on a use instance have no binder record
- where: packages/svg/src/parse.ts:215 (parseElement)
- scenario: A visible use element references a symbol and has a child animateTransform translating the instance. The importer creates a track for the use element and parses its visible copy, but the use branch never records the instance transform. The binder drops the track, so the copy stays put.
- evidence: read
- severity: medium
- size: function
- cause: use expansion skips transform recording at the instance boundary
- confidence: sure

## Invalid font-variant keywords can erase an inherited caps variant
- where: packages/svg/src/propertyText.ts:121 (badFontVariant)
- scenario: A group sets font-variant:small-caps and a text inside it has font-variant:small-cap from a typo. CSS rejects the typo and preserves inherited small caps. This validator accepts the unknown word, so the cascade selects it and the reader produces no caps variant.
- evidence: read
- severity: low
- size: function
- cause: shorthand validator checks conflicts without validating its keywords
- confidence: sure

## Image pattern visibility ignores the pattern's ancestors
- where: packages/svg/src/patterns.ts:183 (pictureOpacity)
- scenario: An image-only pattern is defined inside a group with visibility="hidden" and used by a visible rectangle outside that group. The pattern image inherits hidden visibility from its definition's ancestors. The reader derives its style from an empty context at the pattern and paints an opaque tile instead.
- evidence: read
- severity: low
- size: line
- cause: incomplete cascade for the pattern image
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
<!-- done: 12 findings, files read: 47 -->
