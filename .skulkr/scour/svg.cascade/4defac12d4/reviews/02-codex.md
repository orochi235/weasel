## An animation loses its implicit endpoint for an absolute font size in inches
- where: packages/svg/src/cascade/underlyingValue.ts:36 (inheritedValueOf)
- scenario: A text element with font-size="1in" and a CSS animation whose only font-size key is to { font-size: 48px } renders at 96px at rest. The underlying-value reader returns 1in, which the animation's numeric reader rejects, so the animation loses the implicit 96px starting key.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the animation base retains an absolute length in its authored unit
- confidence: sure

## The settled root font size and rendered root font size can disagree
- where: packages/svg/src/cascade/cascade.ts:95 (settledSheet)
- scenario: An SVG with width="10em" starts at 16px. A rule inside @media (min-width: 150px) sets the root font size to 10px. The first pass picks 10px and settles the width at 100px. The final sheet drops that rule, so deriveStyle renders root text and em-sized descendants using 16px even though the documented first-pass decision picked 10px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the settled size is stored for viewport consumers alone
- confidence: sure

## The root's initial media pass ignores inline font shorthands
- where: packages/svg/src/cascade/rootStyle.ts:11 (rootStyleOf)
- scenario: With width="10em" and style="font: 30px sans-serif", a min-width: 200px rule containing svg { font-size: 40px !important } should participate in the first pass because the root's own inline font makes the viewport 300px wide. rootStyleOf only looks for a literal font-size declaration, so the first pass uses 160px and misses that rule. A semantically equivalent inline font-size: 30px picks it up.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the early style reader bypasses shorthand expansion
- confidence: sure

## Root viewport sizing keeps declarations cancelled by revert
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: In an SVG with viewBox="0 0 100 100" and style="width: 240px; width: revert", the prior inline width should be rolled back and the viewport should take the viewBox width of 100. The early reader skips revert and leaves 240px in effect for both the viewport and media queries.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: revert is filtered out instead of participating in the cascade
- confidence: sure

## Invalid text-decoration-line declarations can remove valid underlines
- where: packages/svg/src/cascade/shorthands.ts:83 (SHORTHANDS)
- scenario: A text element with style="text-decoration: underline; text-decoration-line: red" loses its underline. The alias validates red with the shorthand grammar, where a color-only declaration is valid and resets the line to none. The longhand must reject red and keep the earlier underline.
- evidence: read
- severity: low
- fix: packages/svg/src/properties/propertyText.ts
- size: function
- cause: the alias validates with the shorthand grammar
- confidence: sure

## Font accepts an invalid line-height and replaces valid font settings
- where: packages/svg/src/cascade/shorthands.ts:42 (fontLonghands)
- scenario: For style="font-size: 24px; font: 12px/banana Arial", the entire shorthand should be dropped and the text should stay at 24px. The expander only checks that the line-height token is nonempty, and isDeclarationInvalid has no line-height reader, so 12px and Arial both take effect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: an unchecked shorthand component lets the whole declaration through
- confidence: sure

## Decoration loss reporting keeps a style reset by a later shorthand
- where: packages/svg/src/cascade/shorthands.ts:76 (SHORTHANDS)
- scenario: A text element with style="text-decoration-style: wavy; text-decoration: underline" correctly draws a solid underline, but noteDropped still reports losing the wavy style. The shorthand resets the style to solid, so the output has no loss to report.
- evidence: read
- severity: low
- fix: packages/svg/src/properties/propertyText.ts
- size: function
- cause: the cascade treats the decoration shorthand as a single property
- confidence: sure

## Inherited geometry has a different base in animation and static drawing
- where: packages/svg/src/cascade/underlyingValue.ts:57 (ownValueOf)
- scenario: With a group declaring style="x: 40px" and a child rectangle declaring style="x: inherit", an animation with only a to key for x starts at 40, but the static shape starts at 0. The underlying-value walk follows explicit inherit to the group while geometryAttribute returns null for inherit and the shape reader substitutes its zero default.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssGeometry.ts, packages/svg/src/properties/lengths.ts
- size: function
- cause: geometry inheritance is resolved only for animations
- confidence: sure

## A switch ignores every child in an SVG without xmlns
- where: packages/svg/src/cascade/conditional.ts:41 (drawnChildren)
- scenario: Import <svg><switch><rect width="20" height="10"/></switch></svg>. The importer accepts unnamespaced SVG elements and would draw the same rectangle directly under the root, but the switch requires a non-null SVG namespace and produces no nodes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the switch uses a stricter namespace test than the drawing walk
- confidence: sure

## A nested viewport silently loses overflow clipping when overflow is auto
- where: packages/svg/src/cascade/dropped.ts:59 (noteDropped)
- scenario: A nested svg with overflow="auto", width="20", and a 40-unit-wide rectangle paints past its viewport edge. The svg rule in OWN calls for reporting lost clipping for values other than visible, but bagOf discards auto using the shared unset predicate before the rule is consulted.
- evidence: read
- severity: low
- fix: packages/svg/src/cascade/attributes.ts, packages/svg/src/cascade/own.ts
- size: function
- cause: the shared neutral-value predicate suppresses meaningful auto values
- confidence: sure

## A valid font shorthand with a decimal weight can be dropped before validation
- where: packages/svg/src/cascade/shorthands.ts:15 (WEIGHT)
- scenario: With style="font: .5e3 16px Arial", the weight is the CSS number 500. The weight recognizer rejects number syntax that starts with a decimal point or uses an exponent, and the size recognizer rejects the weight token too, so the entire declaration is dropped. The equivalent font: 500 16px Arial is accepted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the font shorthand matches a narrower number grammar than CSS
- confidence: sure

## Files read

packages/svg/src/cascade/attributes.ts
packages/svg/src/cascade/cascade.ts
packages/svg/src/cascade/conditional.ts
packages/svg/src/cascade/dropped.ts
packages/svg/src/cascade/own.ts
packages/svg/src/cascade/rootStyle.ts
packages/svg/src/cascade/shorthands.ts
packages/svg/src/cascade/styleAt.ts
packages/svg/src/cascade/underlyingValue.ts
packages/svg/src/cascade/useInstances.ts

<!-- done: 11 findings, files read: 10 -->
