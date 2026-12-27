## An invalid CSS geometry declaration erases an earlier valid one
- where: packages/svg/src/cascade/cascade.ts:207 (cascadeWith)
- scenario: A rect with width="10" and style="width: 40px; width: 5" draws 10 units wide. CSS rejects the nonzero unitless width, so the earlier 40px declaration should still win. The cascade accepts both widths and the geometry reader rejects the invalid winner only after the 40px value is gone.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/shorthands.ts, packages/svg/src/cssAnimation/cssGeometry.ts
- size: function
- cause: geometry validation after cascade selection
- confidence: sure

## Namespace-free SVG loses every branch of a switch
- where: packages/svg/src/cascade/conditional.ts:41 (drawnChildren)
- scenario: parseSvg accepts a standalone SVG string with no xmlns. A rect in the root draws, but the same rect wrapped in a switch draws nothing because its namespaceURI is null. The switch should select that supported child under the same namespace rules as ordinary traversal.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/hiddenElement.ts
- size: line
- cause: switch and ordinary traversal disagree on absent namespaces
- confidence: sure

## An important revert-layer can expose a declaration from the layer it rolls back
- where: packages/svg/src/cascade/cascade.ts:215 (takeLonghand)
- scenario: Give a rect fill="blue" and a stylesheet with @layer a { rect { fill: red; fill: revert-layer !important } }. The important declaration rolls back layer a, so the blue presentation attribute should stand. The snapshot for the important pass already contains the normal red declaration from a, so the rect imports red.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback snapshot retains normal declarations from the same layer
- confidence: sure

## An inline revert leaves an earlier root size declaration in effect
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: A root with style="width: 640px; width: revert" and no width or viewBox still gets a 640-unit viewport and matches min-width: 600px. The winning revert should clear the author width and leave the 300-unit default viewport. The main cascade already removes the width in this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback keyword skipped before precedence is resolved
- confidence: sure

## An invalid line-height in a font shorthand still changes the font
- where: packages/svg/src/cascade/shorthands.ts:42 (fontLonghands)
- scenario: A text element styled font: 16px serif; font: bold 30px/banana sans-serif imports as bold 30px sans-serif. The second shorthand has an invalid line-height and should be ignored as a whole.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shorthand accepts any nonempty line-height token
- confidence: sure

## A root's inline font shorthand is missing from the first media pass
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: A root with width="10em" and style="font: 20px serif" has a rule @media (min-width: 180px) { svg { font-size: 40px !important } }. The first pass should see the inline 20px font and match at 200px, yielding a 400px settled viewport. It sees 16px instead, so the query first matches in the second pass and the viewport stays at 200px even though text then uses 40px. Spelling the same inline font with longhands gives the expected viewport.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/shorthands.ts
- size: function
- cause: root's inline lookup bypasses shorthand expansion
- confidence: sure

## A decoration style written as text-decoration-line can erase an underline
- where: packages/svg/src/cascade/shorthands.ts:83 (SHORTHANDS)
- scenario: A text element with style="text-decoration: underline; text-decoration-line: dashed" loses its underline. The line longhand rejects dashed, so the earlier shorthand should still draw an underline. Mapping the longhand directly to the shorthand admits dashed as a valid style with no line.
- evidence: read
- severity: low
- fix: packages/svg/src/properties/propertyText.ts
- size: function
- cause: line longhand validated with the shorthand grammar
- confidence: sure

## An absolute font size in centimeters vanishes as an animation base
- where: packages/svg/src/cascade/underlyingValue.ts:37 (inheritedValueOf)
- scenario: Text with font-size="0.5cm" and a SMIL animate child with attributeName="font-size", to="30", and dur="1s" has a supported static font size of about 18.9 user units. The to-only animation needs that number as its first value. The animation base returns "0.5cm" and the SMIL numeric reader rejects it, so the to-only animation has no starting value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inherited font size exported to animation before absolute unit conversion
- confidence: sure

## The all shorthand silently drops a reset that changes the drawing
- where: packages/svg/src/cascade/dropped.ts:19 (skip)
- scenario: A rect with style="fill: red; opacity: .5; all: initial" imports semitransparent red instead of opaque black. There is no warning for the dropped reset despite the stylesheet documentation promising a warning where a dropped property changes the drawing.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/shorthands.ts
- size: design
- cause: a cascade-wide reset is classified as page-only CSS
- confidence: sure

## Explicitly inherited baseline lengths are recomputed at the child's font size
- where: packages/svg/src/cascade/own.ts:129 (ownOf)
- scenario: A nested tspan with font-size="40px" and baseline-shift="inherit" takes its shift from an outer tspan with font-size="20px" and baseline-shift="1em". The outer shift computes to 20 units. ownOf obtains its raw 1em and reads it with the inner run's 40px font size, so the inner run gets a 40-unit shift.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts
- size: function
- cause: explicit inheritance carries a specified length without its computed value
- confidence: sure

## Revert brings back a geometry presentation attribute it should clear
- where: packages/svg/src/cascade/cascade.ts:216 (takeLonghand)
- scenario: A rect with x="30" and style="x: revert" still starts at x=30. The winning revert should roll past the author origin, including the x presentation attribute, to the initial x=0. Because x lives outside the presentation-attribute cascade, deleting the CSS winner makes the geometry reader fetch x="30" again.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssGeometry.ts
- size: design
- cause: rollback deletes the CSS value without accounting for the attribute fallback
- confidence: sure

## The font shorthand rejects valid exponent notation for its size
- where: packages/svg/src/cascade/shorthands.ts:15 (SIZE)
- scenario: Text with style="font: 2e1px serif" retains its inherited size and family. The shorthand should set 20px and serif. The same size written as font-size: 2e1px goes through the length reader and yields 20px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shorthand size grammar omits the exponent accepted by the length reader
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
