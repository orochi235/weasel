## A foreign namespace can impersonate Weasel's paint-server namespace
- where: packages/svg/src/svgTag.ts:25 (tagOf)
- scenario: An SVG contains a definition named `wzl:conicGradient` with `xmlns:wzl="urn:another-editor"` and a shape references its ID. Dispatch recognizes it as Weasel's conic gradient because its literal prefix is `wzl`. It should remain a foreign definition and the shape should use its paint fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: foreign prefix shares the reserved namespace's dispatch key
- confidence: sure

## Explicit initial whitespace mode inherits preservation
- where: packages/svg/src/textWhitespace.ts:15 (preservesSpace)
- scenario: Import `<g style="white-space:pre"><text style="white-space:initial">a  b</text></g>`. The child keeps both spaces because `ownValue` returns undefined for CSS-wide keywords and the walk reaches the parent. The initial mode is normal, so the child should read as `a b`. The same reset is ignored against a local `xml:space="preserve"`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial and absent declarations have the same lookup result
- confidence: sure

## Embedding a fallback can overwrite a face explicitly requested elsewhere
- where: packages/svg/src/textModes.ts:89 (withTextMode)
- scenario: Register an embeddable face under the kit family key `Brand Font` and a different embeddable default fallback. Export one label requesting `Brand Font` and a later label requesting `Brand Font, serif`, with no face registered under that full list and substitution enabled. The kit resolves the full-list request to the default fallback. Both embeddings are declared as Brand Font at normal 400, so the fallback replaces the first label's actual face in the SVG.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: embedded-face key identifies the declared alias without identifying the resolved font
- confidence: sure

## A layout callback that declines a label can leave its visible text outside the viewBox
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Serialize a long, loaded-font label in a narrow box with a `textLayout` callback that supplies layouts only for selected nodes and returns undefined for the label. The writer falls back to unwrapped live text, while bounds stop at the authored box. With the same callback omitted, bounds use the unwrapped measurement and include the overflow. A failed or unmeasured supplied layout should take the same bounds fallback as the writer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout fallback checks whether a callback exists rather than whether its result is usable
- confidence: sure

## A supported revert declaration fails its feature query
- where: packages/svg/src/supports.ts:27 (evaluateSupports)
- scenario: Import a stylesheet with `@supports (fill: revert) { rect { fill: red } }`. The fill cascade implements `revert` by rolling back author declarations, but the supports leaf delegates to a reader that returns false for that keyword, so the red rule is skipped. The same mismatch applies to `revert-layer`.
- evidence: read
- severity: low
- fix: packages/svg/src/properties.ts
- size: line
- cause: feature-query keyword handling omits the cascade's rollback keywords
- confidence: sure

## Round-trip comparison can equate coordinates farther apart than its tolerance
- where: packages/svg/src/testing/roundTrip.ts:150 (normalizePair)
- scenario: Compare two otherwise identical parsed images with x values 10.0006 and 10.0014. Their difference exceeds 0.0005, so snapping leaves them distinct, but both subsequently round to 10.001 and the golden comparison passes. A drift beyond the declared tolerance should compare unequal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent rounding erases differences after the tolerance check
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
<!-- done: 6 findings, files read: 10 -->
