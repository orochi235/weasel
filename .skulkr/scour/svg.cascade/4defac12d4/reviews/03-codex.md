## An important revert-layer lets a normal declaration from the same layer win
- where: packages/svg/src/cascade/cascade.ts:215 (cascadeWith)
- scenario: On a rect with fill="blue", apply @layer theme { rect { fill: red; fill: revert-layer !important } }. The important rollback restores the normal red from the same layer instead of rolling back that layer and exposing blue.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: rollback snapshots precedence levels rather than excluding the entire layer
- confidence: sure

## Switch drops every child of an SVG written without xmlns
- where: packages/svg/src/cascade/conditional.ts:41 (drawnChildren)
- scenario: parseSvg('<svg><switch><rect width="10" height="10"/></switch></svg>') emits no rectangle. The parser accepts unnamespaced SVG elements through tagOf, including this same rect directly under svg, but the switch rejects the child's null namespace before checking its tag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: switch namespace check disagrees with tag dispatch
- confidence: sure

## Root inline revert leaves an earlier width declaration active
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: An SVG with width="200" and style="width:100px;width:revert" uses the 100px inline width to size the viewport and evaluate media queries. The final revert should remove the author width rather than revive an earlier inline declaration.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts, packages/svg/src/stylesheets/media.ts
- size: function
- cause: rollback declarations are skipped before precedence is resolved
- confidence: sure

## A keyframe definition from an inactive container query replaces the active definition
- where: packages/svg/src/cascade/cascade.ts:134 (collectRules)
- scenario: An SVG stylesheet defines @keyframes fade with a red end color, then defines fade with a blue end color inside @container (min-width: 2000px). On a 200px root, a rect using fade still gets the blue definition. The keyframes callback carries the layer but drops the container conditions before the last definition wins.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/stylesheet.ts, packages/svg/src/cssAnimation/cssAnimation.ts
- size: design
- cause: keyframe definitions lose their container query context
- confidence: sure

## The all shorthand silently leaves covered properties in effect
- where: packages/svg/src/cascade/shorthands.ts:96 (longhandsOf)
- scenario: A rect with style="fill:red;opacity:.4;all:initial" stays red and translucent. The reset should set the fill to black and opacity to 1. The cascade stores all as an unrelated property and the dropped-property check also skips it.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/dropped.ts
- size: function
- cause: missing shorthand expansion combined with quiet reporting
- confidence: sure

## Invalid font shorthand line heights overwrite valid lower-ranked font values
- where: packages/svg/src/cascade/shorthands.ts:39 (fontLonghands)
- scenario: Text with style="font-size:24px;font:10px/banana serif" takes a font size of 10px. CSS rejects the entire font declaration because banana is no line height, so 24px should win. The parser checks only whether the extracted line height is empty and the generic longhand validation has no line-height reader.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing line-height grammar validation
- confidence: sure

## An invalid text-decoration-line value clears a valid underline
- where: packages/svg/src/cascade/shorthands.ts:83 (SHORTHANDS)
- scenario: Text with style="text-decoration-line:underline;text-decoration-line:red" loses the underline. Red is valid in the text-decoration shorthand but invalid in its line-only longhand, so the first declaration should survive.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/propertyText.ts
- size: function
- cause: line longhand uses the broader shorthand grammar
- confidence: sure

## Invalid inline root width replaces a valid earlier width
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: An SVG with style="width:100px;width:bogus" and no width attribute or viewBox falls back to the 300px replaced-element width. The 100px declaration should survive the invalid value, including for media queries. The shared property validator has no width entry and the viewport reader rejects bogus only after selection.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: width grammar is checked after cascading
- confidence: sure

## Reverting transform restores the presentation transform
- where: packages/svg/src/cascade/cascade.ts:216 (cascadeWith)
- scenario: A rect with transform="translate(20 0)" and style="transform:revert" still moves 20 units. The cascade drops the transform key to roll back the author origin, but transformOf sees an absent key and reads the author presentation attribute again.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssGeometry.ts
- size: function
- cause: rolled-back declaration is indistinguishable from an absent one
- confidence: sure

## Style elements from arbitrary XML namespaces affect SVG paint
- where: packages/svg/src/cascade/cascade.ts:138 (collectRules)
- scenario: An SVG contains <app:style xmlns:app="urn:app">rect { fill: red }</app:style> as application metadata. The rect is imported red because stylesheet collection accepts the local name style in any namespace. The application element should contribute no author rules.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: namespace wildcard treats foreign data as a stylesheet
- confidence: sure

## An inherited geometry animation starts from a different coordinate than static drawing
- where: packages/svg/src/cascade/underlyingValue.ts:61 (ownValueOf)
- scenario: Put a rect with style="x:inherit" inside a group with style="x:30px" and animate the rect's x with a to-only SMIL animation. The base walk returns 30px from the group's CSS, while the rect is drawn at x=0 before animation because geometryAttribute discards inherit and readLength takes its fallback. The animation and static drawing should agree on the inherited base coordinate.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssGeometry.ts
- size: function
- cause: animation and static geometry resolve CSS inheritance separately
- confidence: sure

## Initial media evaluation ignores the root's inline font shorthand
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: A root with width="10em" and style="font:30px serif" includes @media (max-width:200px) { svg { font-size:50px !important } }. The first media pass starts at 160px because the shorthand is ignored, so it picks 50px and settles the width at 500px. The root's own 30px should seed the first pass at 300px, where that query never applies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: literal property lookup bypasses shorthand expansion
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

<!-- done: 12 findings, files read: 10 -->
