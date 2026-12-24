## An empty pathLength attribute turns a dashed stroke solid
- where: packages/svg/src/statedLength.ts:10 (withStatedLength)
- scenario: Import a 100-unit line with `pathLength=""` and `stroke-dasharray="5 5"`. Number converts the empty attribute to zero and the zero branch removes the dash list. An invalid pathLength should leave the authored dash pattern in user units.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JavaScript numeric coercion accepts an empty SVG number
- confidence: sure

## An outlined marker with its own paint loses even-odd holes
- where: packages/svg/src/strokeOutlineSvg.ts:171 (strokeOutlineXml)
- scenario: Register a marker whose polygon is a pair of concentric, same-winding closed contours with `fillRule: 'evenodd'` and whose fill is red. Export a nib stroke carrying that marker. The separate red head is serialized as a path without its fill rule, so the default nonzero rule fills the hole.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: outline element emission omits the geometry's fill rule
- confidence: sure

## Escaped dots in a layer name merge it with a nested layer
- where: packages/svg/src/stylesheet.ts:49 (CascadeLayers.declare)
- scenario: Declare `@layer theme, override, theme\.buttons;`, put a red rect rule in `@layer theme\.buttons`, a blue rule in `@layer override`, and a green rule later in `@layer theme { @layer buttons { ... } }`. The escaped-dot layer is a separate top-level layer and red should win. Both layer paths become `theme.buttons`, so the later green rule takes the top-level layer's rank and wins.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unescaped segments are joined with a delimiter they can contain
- confidence: sure

## Later keyframes in a lower-priority layer override higher-priority keyframes
- where: packages/svg/src/stylesheet.ts:163 (parseRuleList)
- scenario: With `@layer base, theme;`, put `@keyframes fade` ending at opacity .5 in theme, then put another fade ending at 0 in base. A rect using fade imports the base animation because the keyframe callback feeds a last-write-wins map. The theme layer has higher priority and its fade should win.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts
- size: design
- cause: keyframe registrations discard cascade layer rank
- confidence: sure

## An escaped keyframes name cannot be referenced by its equivalent plain name
- where: packages/svg/src/stylesheet.ts:192 (unquoted)
- scenario: A stylesheet uses `@keyframes f\61 de` and references it with `animation-name: fade`. The keyframe map stores the escaped spelling and the animation looks up fade, so the track is lost. Both spellings denote the same CSS identifier.
- evidence: read
- severity: low
- fix: packages/svg/src/cssAnimationList.ts
- size: function
- cause: names are registered and looked up without CSS escape decoding
- confidence: sure

## A pseudo-element in an ignored :is() branch raises the rule's specificity
- where: packages/svg/src/specificity.ts:38 (maxSpecificity)
- scenario: For a rect with classes chip and active, apply `:is(.chip, #ghost::before) { fill: red }` followed by `.chip.active { fill: blue }`. On a browser selector engine that accepts the pseudo-element as a standalone selector, the validity callback keeps that branch for specificity even though a pseudo-element is excluded from the forgiving :is() list. The phantom ID makes the rect red where the two-class rule should make it blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forgiving selector branches are validated outside their pseudo-class context
- confidence: sure

## A path loses its calibrated dash lengths when it inherits stroke from a group
- where: packages/svg/src/statedLength.ts:20 (withStatedLength)
- scenario: Import `<g stroke="red" stroke-dasharray="2 2"><path d="M0 0H100" pathLength="10"/></g>`. The leaf's stroke is calibrated to 20-unit dashes, but the helper only returns a changed stroke value. The leaf is still tagged as inheriting the entire group stroke, so export suppresses its calibrated attributes and drops pathLength, leaving 2-unit dashes.
- evidence: read
- severity: medium
- fix: packages/svg/src/parseLeaf.ts, packages/svg/src/groupPaint.ts
- size: function
- cause: leaf-specific dash calibration does not invalidate whole-stroke inheritance
- confidence: sure

## Outlined marker gradients stay aligned to the document instead of turning with the marker
- where: packages/svg/src/strokeOutlineSvg.ts:190 (ownPaintHeads)
- scenario: Give an auto-oriented arrow its own left-to-right object-box gradient and use it on a vertical nib stroke. The exporter gives the positioned head's path a gradient resolved against its final axis-aligned box. Red to blue still runs horizontally. The renderer resolves the gradient against the unplaced head and then turns it with the arrow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: own marker paint is serialized after flattening the marker placement into its geometry
- confidence: sure

## A marker's own fill covers the inner half of its line-painted outline
- where: packages/svg/src/strokeOutlineSvg.ts:175 (strokeOutlineXml)
- scenario: Export a blue nib stroke with an arrow that has an opaque red fill and a blue outline whose paint is `'line'`. The blue outline is unioned into the shaft and emitted before the red fill, which covers the inner half of the ring. The renderer draws the red fill first and then the full blue ring.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grouping marker parts by paint changes their draw order
- confidence: sure

## A zero-width text stroke disappears on SVG round-trip
- where: packages/svg/src/strokeAttrs.ts:78 (coreStrokeAttrs)
- scenario: Serialize a text node that has a red stroke with width 0, then parse the result and increase that text's stroke width. The serialized text carries no stroke attributes, so the red stroke and its width are lost. Keeping the zero-width stroke attributes would retain the editable paint while drawing no stroke.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invisible width causes omission of the stroke record
- confidence: sure

## A semicolon inside an import URL truncates the import warning
- where: packages/svg/src/stylesheet.ts:133 (parseRuleList)
- scenario: Import a stylesheet starting with `@import url(data:text/css;base64,YXt9); @import "theme.css";`. The semicolon inside the first URL ends that import early and the remainder is treated as a separate statement. This truncates the first warning and invalidates the import position, so the second import produces no warning even though the context promises one per valid import.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rule-prelude scanner treats nested semicolons as statement delimiters
- confidence: sure

## An escaped at-rule name drops its active styles
- where: packages/svg/src/stylesheet.ts:114 (AT_RULE)
- scenario: Import an SVG stylesheet with `@m\65 dia all { rect { fill: red } }`. CSS decodes the at-keyword as media and the condition applies. The parser sees only m as the keyword, skips the block, and leaves the rect with its default fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: at-keyword recognizer consumes only unescaped word characters
- confidence: sure

## A SMIL fill animation using currentColor loses the whole track
- where: packages/svg/src/smilValues.ts:79 (smilValue)
- scenario: Import a rect with `color="red" fill="currentColor"` and an `animate` child with `attributeName="fill" values="currentColor;blue" dur="1s"`. The static fill resolves to red, but the animation reader rejects the currentColor endpoint and drops the whole track. The animation should start from the target's computed color and move to blue.
- evidence: read
- severity: medium
- fix: packages/svg/src/attributeValue.ts
- size: function
- cause: animation color value reading lacks the target's color context
- confidence: sure

## SVG import reads its own exported trim animation at the wrong scale
- where: packages/svg/src/statedLength.ts:12 (withStatedLength)
- scenario: Export a 100-unit line with a SMIL trim that reaches halfway. The exporter uses `pathLength="1"` and a dash length of 0.5 at that sample. Reimporting skips the calibration with a warning, and the dash target applies 0.5 in user units rather than showing the first 50 units. The exported animation needs the same pathLength conversion on the imported dash samples as on a static dash.
- evidence: read
- severity: medium
- fix: packages/svg/src/smilShapes.ts, packages/svg/src/smilBinder.ts, packages/svg/src/smilPaints.ts
- size: design
- cause: animated dash tracks bypass pathLength calibration
- confidence: sure

## A marker outline's gradient uses the ring's expanded box instead of the head's box
- where: packages/svg/src/strokeOutlineSvg.ts:193 (ownPaintHeads)
- scenario: Export a horizontal nib stroke with an arrow whose thick outline uses its own object-box gradient. The gradient is attached to the expanded ring path and its stops are distributed over the ring's larger box. The renderer resolves that same gradient against the head before its outline is expanded, so the colors reach different positions even without a rotation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: outlining the marker changes the paint's reference geometry
- confidence: sure

## Files read

packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/statedLength.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts
<!-- done: 15 findings, files read: 7 -->
