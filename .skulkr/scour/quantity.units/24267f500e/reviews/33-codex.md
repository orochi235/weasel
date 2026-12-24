## A scale bar can have a negative screen width under a reflected scope
- where: packages/quantity/src/scaleBar.ts:59 (scaleBar)
- scenario: A nested scope with scale -1 represents a reflected coordinate axis, as supported by affine unit conversions. At 10 pixels per unit the default bar gets a negative fit, falls back to its shortest length, and returns a negative screen width. The reflection should leave the width and fit unchanged.
- evidence: read
- severity: medium
- size: line
- cause: signed coordinate factor used as a screen distance
- confidence: sure

## A reversed stepped ramp changes color at the exact mapped seam
- where: packages/quantity/src/tones.ts:51 (rescaledTones)
- scenario: Use the decreasing conversion from the tone tests with stepped stops at 0 (cold) and 10 (hot). The original value 10 is hot. On reversing, both stops start at the mapped 10 and the cold stop comes last, so the converted value at the seam reads cold. Conversion should preserve hot at that value and cold immediately on the cold side.
- evidence: read
- severity: medium
- size: design
- cause: reversing thresholds without reversing seam ownership
- confidence: sure

## An arrow key from infinity can skip the exact finite endpoint
- where: packages/quantity/src/spin.ts:64 (spinKey)
- scenario: A number field computes its max as 0.1 + 0.2, uses step 0.1 and enables an endless max. Press End and then ArrowDown. The track subtracts one step and rounds to 0.3, so the result differs from the configured finite endpoint 0.30000000000000004. The first fine step off the infinity stop should return the endpoint itself.
- evidence: read
- severity: low
- size: function
- cause: recomputing the finite endpoint by decimal rounding
- confidence: sure

## Reversing a blended tone ramp changes the spoken name between stops
- where: packages/quantity/src/tones.ts:49 (rescaledTones)
- scenario: Enable blend on the two named stops in the decreasing-axis tone test, with low at 0 and high at 10. At 2.5 the original ramp speaks “low.” After conversion to the down unit, the color still interpolates to the same shade, but the reversed ramp speaks “high” at -2.5. The conversion should preserve the name along with the color.
- evidence: read
- severity: medium
- size: design
- cause: interpolation order also determines the spoken band
- confidence: sure

## Parentheses let unary arithmetic bypass the ban on offset units
- where: packages/quantity/src/unitExpr.ts:179 (parseUnitExpr)
- scenario: With the Kelvin/Celsius system from the expression tests, enter `-(10degC)`. The group collapses to a value node, so unary minus silently rewrites it as the literal `-10degC` and resolves 263.15 K. A unary operation on a parenthesized temperature point should be rejected under the same rule as other arithmetic on offset units. The directly signed literal `-10degC` should still work.
- evidence: read
- severity: low
- size: function
- cause: grouping is erased before deciding whether a minus signs a literal
- confidence: sure

## Formatting an infinity in a reversed unit preserves the wrong sign
- where: packages/quantity/src/units.ts:143 (formatUnit)
- scenario: With the supported axis system `{ base: 'up', units: { up: 1, down: -1 } }`, format the positive infinite endpoint in down units. `formatUnit(Infinity, 'down', system)` returns `∞` before applying the conversion. In down units the endpoint is negative infinity, as `qty(tag(Infinity, unit(), 'up')).to('down', system).text` also shows.
- evidence: read
- severity: medium
- size: line
- cause: infinity handling precedes conversion to display units
- confidence: sure

## A same-unit view conversion changes the stored amount
- where: packages/quantity/src/view.ts:73 (QuantityView.to)
- scenario: Convert `qty(tag(0.1, unit(), 'ft'))` to `ft` or its catalog alias `′` in IMPERIAL_INCHES. Multiplying and then dividing by 12 produces 0.10000000000000002, which is exposed through value and toJSON. Changing the spelling or converting to the same unit should keep the original amount exactly, as the method's conversion comment promises.
- evidence: read
- severity: low
- size: line
- cause: identity conversion still multiplies and divides
- confidence: sure

## A root scope can apply a conversion to its own base units
- where: packages/quantity/src/scope.ts:32 (toRoot)
- scenario: Reuse a millimeter assembly scope with scale 1/25.4 as the root when opening that assembly on its own. Resolving 25.4mm with that scope alone returns 1, although the root base is millimeters and the scope contract says the outermost scale is 1. The inverse has the matching extra division and lengthInRoot also multiplies the outermost scale.
- evidence: read
- severity: medium
- size: design
- cause: the root is typed and walked as another enclosing boundary
- confidence: sure

## Files read

packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts
<!-- done: 8 findings, files read: 7 -->
