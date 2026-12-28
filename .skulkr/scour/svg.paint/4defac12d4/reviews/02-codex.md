## Text drops markers when its stroke paint is none
- where: packages/svg/src/paint/readPaint.ts:176 (coreStroke)
- scenario: A text element or tspan with stroke="none" and a valid marker reference reaches readStroke, which deliberately keeps marker-only strokes. coreStroke then returns undefined because corePaint maps none to null, discarding the marker reference and the stroke's geometry settings before the text model can retain them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker-only stroke rejected during lowering
- confidence: sure

## A reflected child inherits its group's unreflected bounds gradient
- where: packages/svg/src/paint/groupPaint.ts:52 (inheritsFrom)
- scenario: A group sets a left-to-right objectBoundingBox gradient and a rectangle inside it has transform="translate(100 0) scale(-1 1)". The leaf bake reflects the gradient's box fractions along with the rectangle, but inheritsFrom still marks its fill inherited because only world and local paints count as moved. The imported rectangle then takes the group's left-to-right gradient instead of showing the reflected right-to-left gradient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inheritance check ignores changes to bounding-box fractions
- confidence: sure

## An opaque text run picks up the containing group's fill opacity
- where: packages/svg/src/paint/groupPaintXml.ts:66 (fitLeafXml)
- scenario: A text node inherits a group's red fill at opacity .25 and one run replaces that fill with an opaque blue paint. Export removes the inherited attributes from the text element and emits a blue tspan without fill-opacity. The run writer sees no opacity on a text node that carries only the inheritance flag, and fitLeafXml skips the tspan. SVG then draws the blue run at .25 opacity too.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts, packages/svg/src/write/serialize.ts
- size: function
- cause: ancestor paint attributes unavailable to run overrides
- confidence: sure

## Gradient templates resolve inherited stop colors in the template's style
- where: packages/svg/src/paint/gradientChain.ts:45 (inheritedStops)
- scenario: A linearGradient containing stops with stop-color="currentColor" serves as a template for another linearGradient with color="blue" and no stops. SVG's copied stops inherit from the referencing gradient. The importer reads the template's original stop elements and resolves currentColor in their original ancestry, so the blue gradient imports black when the template has no color.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/gradientStops.ts, packages/svg/src/cascade/styleAt.ts
- size: design
- cause: template stops read outside the referencing gradient's style context
- confidence: sure

## A held gradient bypasses the registered SVG writer
- where: packages/svg/src/paint/paintServers.ts:228 (paintServerXml)
- scenario: A caller overrides a built-in gradient kind's toSvg writer, which is used for a normal definition. Export the same document-space paint on a path whose nonuniform frame is kept for its stroke. The export supplies a held map, and paintServerXml returns the built-in gradient XML without calling the registered writer. The exported definition then depends on whether the unrelated stroke made the path keep its frame.
- evidence: read
- severity: low
- fix:
- size: design
- cause: held definition takes a separate dispatch path
- confidence: sure

## SVG gradients change color when their stops have different opacities
- where: packages/svg/src/paint/gradientStops.ts:40 (readStops)
- scenario: Import a linear SVG gradient from opaque red to blue with stop-opacity="0". SVG interpolates the stop colors and their opacities independently, giving a half-opaque purple midpoint. Passing the packed stop colors to the kit's premultiplied ramp instead gives a half-opaque red midpoint. Exporting a kit ramp with those endpoints as native SVG makes the reverse change.
- evidence: read
- severity: medium
- fix: packages/svg/src/paint/gradients.ts, packages/paint/src/ramp.ts
- size: design
- cause: SVG stop interpolation and kit alpha interpolation use different math
- confidence: sure

## Invalid suffixes on gradient offsets are read as valid numbers
- where: packages/svg/src/paint/gradientStops.ts:17 (parseRatio)
- scenario: An SVG with a first stop at zero and a later stop with offset="0.5px" has an invalid offset because the attribute accepts a number or a percentage. The reader accepts the numeric prefix and places the stop halfway across the gradient, instead of applying the missing-offset default and clamping it against the preceding stop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric prefix parsed without validating the unit
- confidence: sure

## A held gradient loses its template's gradientTransform
- where: packages/svg/src/paint/readGradients.ts:103 (collectGradients)
- scenario: A gradient marked wzl:held="true" has href="#template" and inherits gradientTransform="translate(40 0)" from that template. warnGradientTransform finds the inherited transform and suppresses its warning because the gradient is held. collectGradients then reads the attribute directly from the referencing element, stores identity, and paints the gradient 40 units away from the intended position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: held-map extraction bypasses gradient attribute inheritance
- confidence: sure

## Files read

packages/svg/src/paint/bitmapHref.ts
packages/svg/src/paint/fadePaint.ts
packages/svg/src/paint/fillPaint.ts
packages/svg/src/paint/gradientChain.ts
packages/svg/src/paint/gradientStops.ts
packages/svg/src/paint/gradients.ts
packages/svg/src/paint/groupPaint.ts
packages/svg/src/paint/groupPaintXml.ts
packages/svg/src/paint/paintServers.ts
packages/svg/src/paint/readGradients.ts
packages/svg/src/paint/readPaint.ts

<!-- done: 8 findings, files read: 11 -->
