## Embedded fallback faces can overwrite each other
- where: packages/svg/src/textModes.ts:89 (withTextMode)
- scenario: With Inter loaded and Roboto configured as the loaded substitute, embed a regular label requesting `Inter` followed by one requesting the unregistered family list `Inter, sans-serif`. The exact request resolves to Inter and the list request resolves to Roboto under the substitute policy. Both embeddings are declared as Inter at the same weight and style, so the second overwrites the first and the label that was drawn in Inter opens in Roboto.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: embedded aliases are keyed by the first requested family
- confidence: sure

## Round-trip normalization can hide differences larger than its tolerance
- where: packages/svg/src/testing/roundTrip.ts:153 (normalizePair)
- scenario: Compare a parsed image x of 10.00051 with a reparsed x of 10.00149. The difference exceeds 0.0005, so snapped leaves it alone, but independently rounding both to 10.001 makes the golden comparison pass.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent rounding after tolerance comparison
- confidence: sure

## CSS white-space initial leaves an inherited preserve value active
- where: packages/svg/src/textWhitespace.ts:17 (preservesSpace)
- scenario: Import `<text style="white-space:pre">A<tspan style="white-space:initial">B  C</tspan></text>`. The CSS-wide initial value resets to normal, so B and C should have one space between them. ownValue returns undefined for initial and the walk takes the ancestor's preserve value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial and missing declarations share the same branch
- confidence: sure

## A foreign namespace can impersonate a private SVG paint tag
- where: packages/svg/src/svgTag.ts:28 (tagOf)
- scenario: Import SVG containing a referenced `<wzl:conicGradient>` with `xmlns:wzl="urn:other-editor"`. tagOf returns the same dispatch key as for urn:weasel-js:svg, so the gradient reader can use the foreign element instead of treating its paint reference as unresolved and using its fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: foreign prefixes share the private namespace dispatch key
- confidence: sure

## Direct supports queries reject declarations with CSS comments
- where: packages/svg/src/supports.ts:24 (evaluateSupports)
- scenario: Call the exported helper with `(fill /* brand color */: red)`. The stylesheet declaration scanner strips comments and honors this fill, while the helper passes the comment to parseDeclaration as part of the property name and answers false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: condition input skips CSS comment removal
- confidence: sure

## Automatic bounds omit glyph overhang for live text exported without a layout callback
- where: packages/svg/src/textBounds.ts:37 (textInkBox)
- scenario: Serialize a tight, left-aligned label in a loaded italic face whose opening glyph has a negative left side bearing, with no explicit viewBox or textLayout option. The box and advance-based line bounds start at the anchor, and the available glyph outline is skipped, so the viewBox clips ink left of the anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline ink is gated on the caller supplying layout
- confidence: sure

## Bounds bottom-align text that live SVG writes at the top
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Export bottom-aligned live text with two measured 20-unit lines in a 20-unit-high box and omit textLayout and viewBox. The fallback layout shifts the ink upward to fit the bottom edge, so its maximum y stays near the box bottom. The serializer starts at the box top and steps down for the second line, whose ink can extend past that viewBox.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback bounds retain vertical alignment absent from SVG positioning
- confidence: sure

## Files read

packages/svg/src/supports.ts
packages/svg/src/svgTag.ts
packages/svg/src/testing/documentScene.ts
packages/svg/src/testing/roundTrip.ts
packages/svg/src/textAnchor.ts
packages/svg/src/textBounds.ts
packages/svg/src/textLang.ts
packages/svg/src/textModes.ts
packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts

<!-- done: 7 findings, files read: 10 -->
