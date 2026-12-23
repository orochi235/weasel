## A foreign namespace can impersonate the Weasel paint namespace
- where: packages/svg/src/svgTag.ts:28 (tagOf)
- scenario: A document binds xmlns:wzl="urn:other" and defines a wzl:conicGradient referenced by a rect's fill. tagOf returns the same key as a gradient in urn:weasel-js:svg, so readGradients treats the foreign definition as a Weasel paint server and can use it instead of the reference's fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: foreign prefix collides with reserved dispatch key
- confidence: sure

## Round-trip comparison can hide geometry changes beyond its tolerance
- where: packages/svg/src/testing/roundTrip.ts:153 (normalizePair)
- scenario: A rectangle's x changes from 10.00049 to 9.99951 during a round trip. The 0.00098 difference exceeds TOLERANCE so snapped keeps both values, but rounding both to 10 makes the comparison pass.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding after tolerance comparison erases out-of-tolerance differences
- confidence: sure

## A text instance loses the language of its use element
- where: packages/svg/src/textLang.ts:13 (inheritedLang)
- scenario: A defs element contains an untagged text with style="text-transform:uppercase" and content "istanbul". A use element references it and sets xml:lang="tr". The text importer walks the original defs ancestry, so the instance has no Turkish language and loses the locale-sensitive dotted uppercase I.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: language lookup walks the source tree instead of the use instance tree
- confidence: sure

## A text instance ignores white-space on its use element
- where: packages/svg/src/textWhitespace.ts:16 (preservesSpace)
- scenario: A defs element contains an unstyled text "A  B" and a use element references it with style="white-space:pre". The imported instance reads whitespace from the original text's ancestors and collapses the two spaces even though its instance inherits pre.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: whitespace lookup walks the source tree instead of the use instance tree
- confidence: sure

## An explicit white-space reset inherits preservation during import
- where: packages/svg/src/textWhitespace.ts:17 (preservesSpace)
- scenario: A group sets white-space:pre and its text child sets white-space:initial with content "A  B". ownValue cannot read the CSS-wide keyword as a whitespace mode, so the walk reaches pre and keeps both spaces. The initial value is normal and should collapse them. A supports test for white-space:initial already reports it as honored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whitespace lookup conflates an explicit initial value with inheritance
- confidence: sure

## A layout callback that declines a node can cause its text to be cropped
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: A caller passes textLayout for its own labels and returns undefined for an imported label whose box is narrower than its measured text. textXml falls back to writing that label as an unwrapped live line. The automatic viewBox only sees the box because textInkBox skips its default unwrapped measurement whenever a callback exists, so the same label can clip with the callback and fit without it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback measurement checks callback presence instead of usable layout
- confidence: sure

## An empty run can force a whole label out of embed mode
- where: packages/svg/src/textModes.ts:31 (requestedFaces)
- scenario: A text node has a normal run in a loaded embeddable font followed by an empty run with the font family for future typing. If that second family has no font file, embed mode warns and outlines the entire label despite the visible text requiring only the embeddable face. The outline path already exempts empty runs from needing outlines.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty runs contribute face requirements
- confidence: sure

## A supports guard rejects the marker shorthand the cascade honors
- where: packages/svg/src/supports.ts:27 (evaluateSupports)
- scenario: An SVG stylesheet guards a rule setting marker:url(#dot) on a polyline with @supports (marker: url(#dot)). The cascade expands the same unguarded declaration into marker-start, marker-mid and marker-end and applies them. The condition tests the unexpanded name against the longhand property table and drops the guarded rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declaration queries bypass shorthand expansion
- confidence: sure

## Outlining stretched text silently changes its radial gradient
- where: packages/svg/src/textOutlines.ts:28 (svgTextOutlines)
- scenario: A filled text node with loaded glyph outlines, a radial gradient, and transform [2, 0, 0, 1] is exported with text: 'outline'. The glyphs stretch twice as far horizontally, but paintThroughMatrix replaces the stretched gradient with a circle at sqrt(2) times the original radius. The text outline supplies no warning callback and keeps a frame only for strokes, so a fill-only label silently changes appearance compared with live export.
- evidence: read
- severity: medium
- fix: packages/svg/src/framedPath.ts, packages/svg/src/serialize.ts
- size: design
- cause: nonuniform paint transform is baked even when the paint model cannot represent it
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
<!-- done: 9 findings, files read: 10 -->
