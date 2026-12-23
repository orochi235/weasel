## An empty pathLength turns a dashed path solid
- where: packages/svg/src/statedLength.ts:10 (withStatedLength)
- scenario: A dashed path with an empty pathLength attribute, such as one left blank by an SVG template, loses its dash array because Number('') yields zero. The invalid attribute should leave the dash pattern in user units.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric coercion of empty text
- confidence: sure

## SMIL paint keys using currentColor are dropped
- where: packages/svg/src/smilValues.ts:78 (smilValue)
- scenario: A rect with color="red" and an animation of fill from currentColor to blue fails to produce that color track because the explicit currentColor key becomes null. The same element's underlying fill resolves currentColor through the cascade, so an otherwise equivalent to-only animation can start at red.
- evidence: read
- severity: medium
- fix: packages/svg/src/attributeValue.ts
- size: function
- cause: key reader lacks target color resolution
- confidence: sure

## A dropped pseudo-element branch can still win the cascade
- where: packages/svg/src/specificity.ts:38 (maxSpecificity)
- scenario: With an element matching .item.hot, a rule for :is(.item, #unused::before) can override the .item.hot rule. The DOM accepts #unused::before as a standalone selector without throwing, so the branch passes isValid and contributes an ID. Inside :is() the pseudo-element branch is invalid and the rule should have only .item's specificity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: standalone selector validation inside forgiving lists
- confidence: likely

## A text stroke with a no-line dash exports a solid line
- where: packages/svg/src/strokeAttrs.ts:90 (coreStrokeAttrs)
- scenario: A text node with a painted stroke and dash [Infinity, 4] writes the dash as a regular SVG attribute. A viewer ignores the invalid list and draws a solid stroke. This dash pattern denotes no line, as the path exporter already handles by moving the list to private metadata.
- evidence: read
- severity: medium
- fix: packages/svg/src/strokeOutlineSvg.ts
- size: function
- cause: text export emits a non-finite dash as native SVG
- confidence: sure

## Marker callbacks see the paint opacity instead of the effective stroke opacity
- where: packages/svg/src/strokeOutlineSvg.ts:142 (kitStroke)
- scenario: A varying-width SvgStroke with an opaque paint and stroke opacity 0.25 can use a marker geometry callback that reads stroke.paint.opacity. The outline's SVG fill uses 0.25 while the callback receives an opaque stroke and builds the geometry for that state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opacity override dropped in conversion to Stroke
- confidence: sure

## Distinct cascade layers collide when one identifier contains an escaped dot
- where: packages/svg/src/stylesheet.ts:48 (CascadeLayers.declare)
- scenario: After declaring `@layer ui\.theme, middle, ui.theme`, put competing normal rect fills in the first and middle layers. The middle layer should win. The escaped single identifier and the nested layer share one map key, so ranking the nested layer raises the first layer above middle.
- evidence: read
- severity: low
- fix:
- size: design
- cause: ambiguous dotted layer keys
- confidence: sure

## Later keyframes in an earlier layer can replace the winning animation
- where: packages/svg/src/stylesheet.ts:163 (parseRuleList)
- scenario: Declare @layer base, theme, then define fade inside theme followed by a same-name definition inside base. An element running fade gets base's body because the callback registers definitions in source order and receives no layer. The theme definition has higher layer precedence.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts
- size: design
- cause: keyframe registration discards layer precedence
- confidence: sure

## Escaped keyframe names cannot be found by their plain spelling
- where: packages/svg/src/stylesheet.ts:192 (unquoted)
- scenario: A stylesheet uses `@keyframes f\61 de` and animation: fade 1s. The equivalent CSS identifiers should name the same animation, but registration keeps the literal escape and the lookup for fade misses.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyframe name escapes left undecoded
- confidence: sure

## Files read

packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/statedLength.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts

<!-- done: 8 findings, files read: 7 -->
