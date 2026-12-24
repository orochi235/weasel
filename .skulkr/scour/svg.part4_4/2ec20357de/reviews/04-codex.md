## white-space:initial inherits preservation from its parent
- where: packages/svg/src/textWhitespace.ts:17 (preservesSpace)
- scenario: Import a group with white-space:pre containing a text element with white-space:initial and content "a  b". ownValue discards the CSS-wide keyword, so the walk reaches the group's pre and keeps both spaces. The initial value should collapse them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit initial value treated as absent
- confidence: sure

## Font embedding overwrites distinct fallbacks that share a missing first family
- where: packages/svg/src/textModes.ts:89 (withTextMode)
- scenario: Export two regular text nodes using "Missing, Lato" and "Missing, Roboto" with both fallback faces loaded and embeddable. Both rules are stored under Missing at the same weight and style, so the second replaces the first and both labels render in Roboto.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts
- size: design
- cause: embedded face alias keyed by first requested family instead of resolved face
- confidence: sure

## Round-trip comparison can accept coordinates farther apart than its tolerance
- where: packages/svg/src/testing/roundTrip.ts:153 (normalizePair)
- scenario: Compare a path coordinate of 10.0004 with 9.9996. The difference is 0.0008, so snapped leaves the second coordinate alone, but both round to 10 and the golden comparison passes despite exceeding 0.0005.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding erases differences that exceeded the snap tolerance
- confidence: sure

## Outlining text drops the default black fill
- where: packages/svg/src/textOutlines.ts:25 (svgTextOutlines)
- scenario: Serialize a text node with a loaded outline face and omit its optional fill. Live SVG draws the documented default black. Outline mode passes the omitted fill to textToPathsByPaint, where omission means no glyph fill, so the exported label disappears.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: SVG and kit text disagree on omitted fill
- confidence: sure

## A foreign namespace can masquerade as a Weasel gradient
- where: packages/svg/src/svgTag.ts:28 (tagOf)
- scenario: Import an SVG that binds wzl to a different namespace and contains a wzl:conicGradient with a stop and a referenced id. The tag matches the Weasel gradient dispatch key and the importer uses the gradient in place of the reference's fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: foreign prefix shares the canonical namespace dispatch key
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

<!-- done: 5 findings, files read: 10 -->
