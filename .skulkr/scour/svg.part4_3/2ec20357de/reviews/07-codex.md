## Two-axis Gaussian blur cannot animate through its numeric pairs
- where: packages/svg/src/smilValues.ts:26 (smilKind)
- scenario: An SVG filter animates stdDeviation with values="2 4;6 8". Both are valid horizontal/vertical blur pairs, but stdDeviation is classified as a scalar and the scalar reader rejects both instead of interpolating each axis.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilValues.ts, packages/svg/src/attributeValue.ts
- size: design
- cause: scalar classification for a number-optional-number attribute
- confidence: sure

## Empty pathLength turns a dashed stroke solid
- where: packages/svg/src/statedLength.ts:10 (withStatedLength)
- scenario: Import a dashed path with pathLength="" left by an SVG editor. Number converts the empty attribute to zero and the zero branch strips the dashes. The invalid length should leave ordinary uncalibrated dashes in place.
- evidence: read
- severity: low
- size: line
- cause: numeric coercion before syntax validation
- confidence: sure

## Exported SMIL trims reimport with dashes measured in the wrong units
- where: packages/svg/src/statedLength.ts:12 (withStatedLength)
- scenario: Export a trim that shows half of a 100-unit path with serializeSmilAnimatedSvg, then import that SVG as an animation. The exporter writes pathLength="1" and a visible dash of 0.5. The importer bypasses length calibration when the dash is animated, so playback draws a 0.5-unit dash instead of a 50-unit dash.
- evidence: read
- severity: medium
- fix: packages/svg/src/statedLength.ts, packages/svg/src/attributeValue.ts, packages/svg/src/smilShapes.ts
- size: design
- cause: path-length calibration is absent from dash tracks
- confidence: sure

## An outlined stroke at zero width can still paint a solid marker
- where: packages/svg/src/strokeOutlineSvg.ts:190 (ownPaintHeads)
- scenario: Serialize a path with a nib, width 0, and a registered end marker with an explicit positive size and its own solid fill. strokeToPath and the renderer gate drawing on positive stroke width, but ownPaintHeads calls markerHeads with zero width and the explicit-size head still appears in the SVG.
- evidence: read
- severity: medium
- size: line
- cause: independent marker pass omits stroke visibility gate
- confidence: sure

## Path outline marker callbacks lose the stroke's explicit opacity
- where: packages/svg/src/strokeOutlineSvg.ts:143 (kitStroke)
- scenario: Export a variable-width SvgStroke with a solid paint and opacity 0.3, plus a registered marker whose path callback reads the stroke paint's opacity. The SVG stroke fill uses 0.3, but the callback receives the original opaque paint through kitStroke, producing geometry for the wrong stroke opacity.
- evidence: read
- severity: low
- size: function
- cause: stroke opacity omitted when adapting paint
- confidence: likely

## Escaped of in nth-child loses the selector list's specificity
- where: packages/svg/src/specificity.ts:89 (specificityFor)
- scenario: Put `rect:nth-child(1 o\66  #target) { fill: red }` before `.item.active { fill: blue }` on the first matching rect with both classes and id target. The escaped identifier is CSS's of keyword, so the ID should make red win. The literal whitespace/of regex leaves the ID out and blue wins.
- evidence: read
- severity: low
- size: function
- cause: keyword detection bypasses CSS identifier escapes
- confidence: sure

## Layered keyframes override unlayered keyframes simply by appearing later
- where: packages/svg/src/stylesheet.ts:163 (parseRuleList)
- scenario: Declare an unlayered @keyframes fade ending at opacity 1, then declare @layer base { @keyframes fade { to { opacity: 0 } } }. A rect using fade ends at zero because the later callback overwrites the map entry. The unlayered definition should win over the layered definition.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheet.ts, packages/svg/src/cascade.ts
- size: design
- cause: keyframe registration discards cascade layer
- confidence: sure

## A semicolon inside an unquoted import URL splits the top-level statement
- where: packages/svg/src/stylesheet.ts:133 (parseRuleList)
- scenario: A stylesheet starts with `@import url(data:text/css;charset=utf-8,rect%7Bfill:red%7D); @import url(theme.css);`. The first semicolon fires a warning for a truncated URL, and the remainder disables imports, so the valid second import is silently skipped instead of receiving its own warning.
- evidence: read
- severity: low
- size: function
- cause: rule prelude scanner ignores parentheses
- confidence: sure

## An escaped dot in a layer name aliases a nested layer
- where: packages/svg/src/stylesheet.ts:49 (CascadeLayers.declare)
- scenario: Declare `@layer a\.b { rect { fill: red } } @layer a { @layer b { rect { fill: blue } } }`. The first declaration is a top-level layer whose identifier contains a dot. The second is the nested layer b in the later top-level a. Both get the same key and child entry, so adding higher specificity to the first rule, for example `rect.item`, incorrectly makes red win for that rect. The later top-level layer a should win regardless of specificity.
- evidence: read
- severity: low
- size: design
- cause: unescaped layer segments joined by an ambiguous separator
- confidence: sure

## Files read

packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/statedLength.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts

<!-- done: 9 findings, files read: 7 -->
