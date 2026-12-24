## Feature queries reject explicit inheritance of opacity
- where: packages/svg/src/properties.ts:197 (isDeclarationHonored)
- scenario: A stylesheet puts a fill inside @supports (opacity: inherit). The query evaluates false although a shape with opacity: inherit gets the parent's declared opacity through ownOf.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties.ts
- size: line
- cause: incomplete explicit inheritance table
- confidence: sure

## An image pattern ignores visibility inherited from its definitions
- where: packages/svg/src/patterns.ts:183 (pictureOpacity)
- scenario: Put a supported one-image tile inside <defs visibility="hidden"> and reference it from a visible rectangle. The image's computed visibility is hidden, but the importer starts the cascade at the pattern and gives the tile visible pixels.
- evidence: read
- severity: medium
- fix: packages/svg/src/patterns.ts
- size: line
- cause: cascade starts below the definitions' ancestors
- confidence: sure

## An invalid font variant can erase a valid variant
- where: packages/svg/src/propertyText.ts:121 (badFontVariant)
- scenario: Set font-variant="small-caps" on text, then give that same element style="font-variant: typo". CSS drops the inline declaration and keeps small caps. The validator accepts the token, the cascade takes it, and the reader yields no variant.
- evidence: read
- severity: low
- fix: packages/svg/src/propertyText.ts
- size: function
- cause: font variant validation only checks combinations
- confidence: sure

## Invalid font shorthands can replace valid font styling
- where: packages/svg/src/shorthands.ts:19 (fontLonghands)
- scenario: After font: bold 16px serif, add font: italic italic 20px serif. CSS discards the second shorthand, but the importer accepts both italic tokens, resets the weight, and changes the size.
- evidence: read
- severity: low
- fix: packages/svg/src/shorthands.ts
- size: function
- cause: duplicate shorthand components overwrite each other
- confidence: sure

## Long chains of clip references can escape the parser's nesting error handling
- where: packages/svg/src/parse.ts:99 (readDocument)
- scenario: Import a generated file with thousands of shallow sibling clipPath definitions, each containing a rect and referencing the next clip. collectClipPaths recursively resolves the chain before the try block around parseChildren. A stack overflow escapes parseSvg as a RangeError instead of coming back in ParseResult.error.
- evidence: read
- severity: medium
- fix: packages/svg/src/readClips.ts
- size: function
- cause: recursive reference resolution lacks a depth bound
- confidence: sure

## SVG display tracks cannot preview a shape authored hidden
- where: packages/svg/src/smilDisplay.ts:22 (createDisplayTarget)
- scenario: Import a rect with display="none" and a child <set attributeName="display" to="inline" begin="1s" dur="2s"/> with keepHidden enabled. The earlier ruling assumes readSmil imports no display animation. In this tree smilKind maps display to its stepped kind, smilValue reads inline as 1, and readSmil emits the track. During the active interval the preview only clears its alpha override, leaving the imported hidden flag set, while committing the same sample shows the rect.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilBinder.ts, packages/svg/src/smilDisplay.ts
- size: design
- cause: display preview can suppress drawing but cannot override authored display
- confidence: likely

## Default import drops shapes that SMIL later displays
- where: packages/svg/src/parse.ts:176 (readChild)
- scenario: A rect starts with display="none" and a child <set attributeName="display" to="inline" begin="1s" dur="2s"/>. With default options the result has a display track but no draft for its target, so the shape never appears. The animations pass already knows that display changes when readChild drops the target.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/smilDisplay.ts
- size: function
- cause: static hidden filtering ignores the imported animation
- confidence: sure

## Bounds retain invisible geometry on a trimmed stroke-only path
- where: packages/svg/src/serializeBounds.ts:87 (inked)
- scenario: Serialize a long open path with fill none and a stroke trimmed to its first quarter. With no explicit viewBox, the measured box still includes the path's unpainted far endpoint, because inked always unions the full path bounds into its result. The fallback viewBox includes the blank three quarters.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeBounds.ts
- size: function
- cause: authored geometry is counted independently of fill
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

<!-- done: 8 findings, files read: 47 -->
