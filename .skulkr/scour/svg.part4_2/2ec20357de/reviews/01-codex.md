## Escaped functional pseudo-class names get the wrong cascade weight
- where: packages/svg/src/specificity.ts:71 (specificity)
- scenario: A stylesheet lists `rect { fill: blue }` followed by `:w\\68 ere(rect) { fill: red }`. The escaped name spells `where` and the selector matches the rect. The scorer counts it as an ordinary pseudo-class, making red win where blue should win.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw escaped pseudo-class name lookup
- confidence: sure

## Long SMIL point lists can throw when calculating paced distances
- where: packages/svg/src/smilValues.ts:108 (distance)
- scenario: Import a paced points animation with two generated polygon frames of 100,000 vertices each. Each space-separated list parses, but the distance calculation spreads 200,000 coordinates into one Math.hypot call and can exceed the JavaScript engine's argument limit. It should compute a distance for these lists without throwing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded function argument spread
- confidence: sure

## An outline with private markers can lose the stroke on reimport
- where: packages/svg/src/strokeOutlineSvg.ts:167 (withOutlinedStroke)
- scenario: Round-trip a path carrying an outer-aligned stroke with `paint: { kind: 'none' }` and a registered marker that has its own solid paint. Export hides the marker in the private namespace. On import, readStroke sees no public marker and returns undefined for the none paint. The early return then drops the private marker and the entire stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/readPaint.ts
- size: function
- cause: public stroke filtering precedes private marker restoration
- confidence: sure

## A nonfinite dash becomes a solid shaft after an SVG round trip
- where: packages/svg/src/strokeOutlineSvg.ts:76 (outlinedStrokeAttrs)
- scenario: Export a visible stroke with `dash: [Infinity, 4]` and a registered arrowhead. The outline draws just the head as intended, but the original path carries the nonfinite dash in the SVG dash attribute. The property reader rejects that attribute when the SVG is reopened, leaving the restored positive-width stroke solid.
- evidence: read
- severity: medium
- fix: packages/svg/src/strokeAttrs.ts
- size: function
- cause: special dash state stored only as an invalid SVG dash list
- confidence: sure

## Keyframes inside an unmet container query can override active keyframes
- where: packages/svg/src/stylesheet.ts:156 (parseRuleList)
- scenario: Define `@keyframes fade { to { opacity: .5 } }` followed by `@container (min-width: 10000px) { @keyframes fade { to { opacity: 0 } } }` in a small SVG whose rect uses `animation: fade 1s`. The second definition overwrites the first in the document's keyframe map even though its container condition fails. The rect should animate to .5.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts, packages/svg/src/cssAnimation.ts
- size: design
- cause: keyframe registration drops enclosing container queries
- confidence: sure

## Escaped commas in class selectors split the rule
- where: packages/svg/src/stylesheet.ts:168 (parseRuleList)
- scenario: A rect with class `icon,large` and a stylesheet rule `.icon\,large { fill: red }` should get the red fill. The selector list splitter treats the escaped comma as a separator, so it sends two different selectors to the matcher and the rect receives neither declaration.
- evidence: read
- severity: low
- fix: packages/svg/src/cssScan.ts
- size: function
- cause: selector splitting ignores CSS escapes
- confidence: sure

## An invalid selector in an ordinary selector list leaves its siblings active
- where: packages/svg/src/stylesheet.ts:168 (parseRuleList)
- scenario: `rect, :no-such-pseudo { fill: blue }` applies the blue fill to rects. An ordinary selector list is invalid as a whole when one selector is invalid, so the rect should keep its earlier fill. Splitting the list before validation lets the valid rect selector survive the matcher's exception for the unknown pseudo-class.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts
- size: function
- cause: selector-list members validated independently
- confidence: sure

## Valid CSS-wide resets fail declaration tests
- where: packages/svg/src/supports.ts:27 (evaluateSupports)
- scenario: A parent sets `fill: red` and `@supports (fill: initial) { rect { fill: initial } }` tries to reset its child rect to default black. The normal cascade implements that reset, but the support test sends `initial` to the paint reader and reports false, leaving the rect red.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties.ts
- size: function
- cause: support test bypasses cascade-wide keyword handling
- confidence: sure

## Private gradient dispatch depends on the namespace prefix chosen by the writer
- where: packages/svg/src/svgTag.ts:13 (tagOf)
- scenario: Rename the `wzl` prefix in an exported conic gradient's element and namespace declaration to `w`, keeping the same namespace URI and paint reference. The gradient index expects `wzl:conicgradient`. Dispatch now returns `w:conicgradient`, so the importer loses the conic gradient and uses its fallback paint. A prefix-only rename should preserve the imported paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dispatch uses lexical prefix in place of namespace identity
- confidence: sure

## Outlined strokes repaint fixed-color marker heads in the shaft color
- where: packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)
- scenario: Export a blue variable-width path whose arrowhead is registered with a red solid fill. The outline merges the shaft and the head into one path and paints all of it blue. The original path's marker reference is private, so the native SVG marker cannot supply the red fill. The exported shaft should stay blue and the head red.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts, packages/stroke/src/strokeToPath.ts
- size: design
- cause: shaft and marker geometry merged before applying distinct paints
- confidence: sure

## An outlined non-scaling stroke scales with its SVG
- where: packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)
- scenario: Export an inner-aligned stroke with width `{ px: 4 }` and display the SVG at twice the size specified by its viewBox. The filled outline doubles to eight screen pixels. The `non-scaling-stroke` attribute remains on the zero-width source path and cannot preserve the visible outline's screen-pixel width.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: design
- cause: screen-space stroke baked as user-space fill
- confidence: sure

## Stylesheet cleanup changes quoted selector values
- where: packages/svg/src/stylesheet.ts:92 (parseStylesheet)
- scenario: Use `[data-label="a-->b"] { fill: red }` to style a rect carrying `data-label="a-->b"`, with the CSS in a CDATA section. The selector becomes `[data-label="a b"]` and misses the rect. The HTML comment end token should be ignored only when it is a stylesheet token outside the string.
- evidence: read
- severity: low
- fix: packages/svg/src/cssScan.ts
- size: function
- cause: wrapper cleanup ignores string boundaries
- confidence: sure

## Escaped semicolons discard the start of a selector
- where: packages/svg/src/stylesheet.ts:127 (parseRuleList)
- scenario: A rect with class `icon;large` should match `.icon\;large { fill: red }`. The rule scanner treats the semicolon as a statement delimiter, so it attempts to apply the rule to a type selector named `large` instead.
- evidence: read
- severity: low
- fix: packages/svg/src/cssScan.ts
- size: function
- cause: rule prelude scanning ignores escapes
- confidence: sure

## Invalid branches of forgiving selectors can win the cascade
- where: packages/svg/src/specificity.ts:38 (maxSpecificity)
- scenario: On a rect with class `active`, `rect.active { fill: blue } :is(rect, #unused:no-such-pseudo) { fill: red }` should paint blue. A forgiving selector discards the unknown pseudo-class's branch, leaving only the type selector. The scorer still counts that branch's ID, letting the red rule beat the class.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts, packages/svg/src/stylesheet.ts
- size: function
- cause: specificity includes branches discarded by selector parsing
- confidence: likely

## CSS dash animations reject uppercase NONE
- where: packages/svg/src/smilValues.ts:72 (smilValue)
- scenario: Animate a stroked path's `stroke-dasharray` between `NONE` and `4 2` in CSS keyframes. The static reader accepts the case-insensitive keyword, but the keyframe reader falls through to the number-list parser and drops the entire track. Both readers should accept the solid stroke endpoint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: case-sensitive comparison for a CSS keyword
- confidence: sure

## Nonfinite animation sums pass through as clip values
- where: packages/svg/src/smilValues.ts:93 (addValues)
- scenario: A path animates `stroke-dashoffset` with `from="1e308" by="1e308"`. Each input individually passes the finite check. Adding the two creates an infinite end key, which cannot be played as a finite dash offset or survive JSON export as a number. The reader should reject the overflowing sum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arithmetic result bypasses finite-value validation
- confidence: sure

## Reopening into an existing paged scene ignores the saved page association
- where: packages/svg/src/testing/documentScene.ts:44 (reopened)
- scenario: Reopen a saved document into a scene with the same two page IDs. A root recorded on the first page but positioned fully over the second page is reparented according to its bounds. The helper promises to restore the saved page association, which addSvgDrafts can already do when given the page ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit destination disables page metadata
- confidence: sure

## A stored dash offset is lost when a solid stroke later animates its dash pattern
- where: packages/svg/src/strokeAttrs.ts:123 (dashAttrs)
- scenario: Export a path with `dashOffset: 3` and no static dash list, plus an animation that supplies a dash list and leaves the offset alone. The writer drops the static offset, so SVG draws every animated pattern at phase zero. The offset can be stored on a solid stroke and should take effect when the animated dash list appears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dash offset emission gated on a static dash list
- confidence: sure

## Files read

packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts
packages/svg/src/supports.ts
packages/svg/src/svgTag.ts
packages/svg/src/testing/documentScene.ts

<!-- done: 18 findings, files read: 9 -->
