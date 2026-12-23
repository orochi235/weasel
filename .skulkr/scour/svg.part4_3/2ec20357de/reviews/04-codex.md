## An empty pathLength removes otherwise valid dashes
- where: packages/svg/src/statedLength.ts:10 (withStatedLength)
- scenario: Import a path with `stroke-dasharray="5 5"` and `pathLength=""` (or whitespace only). The empty attribute supplies no SVG number and should leave the dash pattern in user units. Number converts the blank to zero and the importer drops the dash pattern.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JavaScript numeric coercion
- confidence: sure

## Export loses the option that disables the varying-width bevel fallback
- where: packages/svg/src/strokeOutlineSvg.ts:249 (withOutlinedStroke)
- scenario: Round-trip a path with unequal vertex widths and `varyingWidthJoinThreshold: Infinity`, the setting exercised in packages/stroke/src/tessellate/stroke.test.ts. Export writes Infinity, but import discards it and restores the default threshold, so a join that stayed mitered can become beveled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: finite-only read of a supported sentinel
- confidence: sure

## An escaped dot in a layer name collides with a sublayer
- where: packages/svg/src/stylesheet.ts:48 (CascadeLayers.declare)
- scenario: Declare @layer ui\.buttons, overrides, ui.buttons, then give the same selector different fills in ui\.buttons and overrides. The single identifier with a literal dot shares a rank key with the genuine nested layer and its rank is overwritten while walking ui. The escaped layer's fill wins even though overrides was declared later than that top-level layer.
- evidence: read
- severity: low
- fix:
- size: design
- cause: ambiguous dotted layer keys
- confidence: sure

## Keyframes in a nonmatching container override active keyframes
- where: packages/svg/src/stylesheet.ts:163 (parseRuleList)
- scenario: Define `@keyframes pulse` at the top level and redefine it inside `@container (min-width: 1000px)` in a 300px SVG. A target using `animation: pulse 1s` should keep the outer keyframes. The inner block still invokes onKeyframes and replaces the active definition in the document's map.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts
- size: design
- cause: keyframe registration drops container conditions
- confidence: sure

## A comment inside a compound selector turns it into a descendant selector
- where: packages/svg/src/stylesheet.ts:94 (parseStylesheet)
- scenario: An SVG contains `rect/**/.accent { fill: red }` and a standalone `<rect class="accent">`. CSS comments between these tokens leave a compound selector, but the stylesheet parser substitutes a space, so matching now requires an accent descendant of a rect and the fill disappears.
- evidence: read
- severity: low
- fix: packages/svg/src/cssScan.ts
- size: function
- cause: comments converted to selector whitespace
- confidence: sure

## CSS dash animation loses the pathLength conversion when it starts
- where: packages/svg/src/statedLength.ts:12 (withStatedLength)
- scenario: Import a 100-unit path with `pathLength="10"`, a base dash of `1 2`, and CSS keyframes animating the dash from `1 2` to `2 4`. Its static model starts with `10 20`, but the CSS clip supplies `1 2` to `2 4`, since the check only watches SMIL and the CSS value reader does not apply the same conversion. Playback should use `10 20` to `20 40`.
- evidence: read
- severity: medium
- fix: packages/svg/src/attributeValue.ts, packages/svg/src/cssAnimation.ts, packages/svg/src/parseLeaf.ts
- size: design
- cause: path length normalization limited to static style
- confidence: sure

## Unwrapping an outlined stroke also removes the wrapper's clip
- where: packages/svg/src/strokeOutlineSvg.ts:205 (unwrapStrokeGroup)
- scenario: Export a translucent variable-width path, then set `clip-path="url(#crop)"` on its generated group in an SVG editor. The group renders the clipped fill and outline in SVG. Import resolves the clip into the group, then returns only the child and multiplied opacity, so the path renders outside the clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group unwrapped despite remaining group semantics
- confidence: sure

## An outlined marker callback sees a different opacity from the kit renderer
- where: packages/svg/src/strokeOutlineSvg.ts:142 (kitStroke)
- scenario: Register a marker whose path callback varies its geometry with `stroke.paint?.opacity`, using the same callback interface exercised in strokeOutlineSvg.roundTrip.test.ts. Export a variable-width path with opaque red paint and `stroke.opacity: 0.4`. The shaft uses 0.4 and kit lowering supplies 0.4 to the callback, but outline export passes the paint without the override, so its marker geometry differs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stroke opacity override omitted from marker input
- confidence: sure

## A CSS transition between none and a dash list is interpolated as numbers
- where: packages/svg/src/smilValues.ts:115 (dashesAlike)
- scenario: Run CSS keyframes from `stroke-dasharray: none` to `stroke-dasharray: 8 4` with linear easing. The SVG has a discrete change between the keyword and the list at the halfway point. The importer rewrites the keyword as `0 0`, so it can show a `2 1` dash at 25% and never makes the halfway switch.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts
- size: function
- cause: none keyword erased during repeatable-list normalization
- confidence: sure

## A layered keyframes definition can override the unlayered definition
- where: packages/svg/src/stylesheet.ts:163 (parseRuleList)
- scenario: Put an unlayered `@keyframes pulse` first, then another `pulse` inside `@layer defaults`. CSS gives the unlayered definition precedence. The importer forwards both without their layers and the map picks the second definition, so the target animates through the layered values.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts
- size: design
- cause: keyframe registration drops cascade layer
- confidence: sure

## An escaped of keyword loses its selector specificity
- where: packages/svg/src/specificity.ts:89 (specificityFor)
- scenario: Apply a blue fill to rect.active and a red fill to :nth-child(1 \6f f #r) on the first matching rect with id r and class active in a browser that accepts nth-child selector lists. The CSS identifier escape spells of, so the second selector has ID specificity and should win. The regex only sees literal of and gives the selector one pseudo-class, leaving it blue.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matching keyword before CSS escape decoding
- confidence: likely

## An import URL with a semicolon prevents reporting later imports
- where: packages/svg/src/stylesheet.ts:133 (parseRuleList)
- scenario: Use `@import url(data:text/css;charset=utf-8,rect%7Bfill:red%7D); @import "theme.css";` at the top of an SVG stylesheet. The first warning truncates the URL at the inner semicolon, and the leftover URL text sets importsAllowed to false, suppressing the second import warning. Both valid imports should be reported with their full preludes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: at-rule delimiters scanned inside function arguments
- confidence: sure

## A group with a non-finite dash reads back as a different stroke
- where: packages/svg/src/strokeAttrs.ts:140 (dashAttrs)
- scenario: Serialize the group stroke from the inherited-text case in packages/svg/src/dashes.test.ts, with `dash: [4, NaN]`. The leaf is correctly suppressed, but the group itself is written with `stroke-dasharray="4 0"` because trimNumber maps NaN to zero. The parsed group stroke now has a finite dash and draws a line if applied to a new child, whereas the authored stroke suppresses the shaft.
- evidence: read
- severity: low
- fix: packages/svg/src/groupPaintXml.ts, packages/svg/src/readPaint.ts
- size: design
- cause: native dash export coerces non-finite group entries to zero
- confidence: sure

## An em-sized viewport in a use instance takes the definition's font size
- where: packages/svg/src/styleAt.ts:6 (styleAt)
- scenario: Define a nested SVG with width and height of 10em under a 10px font in defs. Give it a rect of width 50% and instantiate the nested SVG with a use element setting font-size to 20px. The rect should be 100 units wide. Viewport lookup finds the instance's SVG, but its em lengths call styleAt, which walks the definition's parents and yields a 50-unit rect.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: DOM ancestors used in place of instance ancestors
- confidence: sure

## Files read

packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/statedLength.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts

<!-- done: 14 findings, files read: 7 -->
