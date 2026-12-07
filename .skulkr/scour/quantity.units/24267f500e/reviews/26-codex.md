## Rounding a default scale-bar length can push it past the pixel limit
- where: packages/quantity/src/scaleBar.ts:93 (longestNice)
- scenario: Use a custom unit with factor 1.234567890126, a base unit with factor 1, pxPerUnit 1, and maxPx 1.234567890126. One custom unit fits exactly, but the twelve-significant-digit rounding returns a 1.23456789013 px bar. The chosen bar should stay within maxPx when a candidate fits.
- evidence: read
- severity: low
- size: function
- cause: rounding after fit selection
- confidence: sure

## A decimal tone seam can take the preceding band's color and name
- where: packages/quantity/src/tones.ts:93 (placeOf)
- scenario: Define a ramp over [0.1, 0.5] with stops at fractions 0 and 0.5. A value of 0.3 is the midpoint, but (0.3 - 0.1) / (0.5 - 0.1) is 0.49999999999999994, so bandIndexAt returns the first stop instead of the stop starting at the midpoint.
- evidence: read
- severity: low
- size: function
- cause: binary normalization drifts below decimal seams
- confidence: sure

## A tagged scale-bar length includes the unit's origin offset
- where: packages/quantity/src/scaleBar.ts:66 (scaleBar)
- scenario: Pass a Kelvin scope whose degC entry has factor 1 and offset 273.15, with lengths containing only { value: 10, unit: 'degC' }. The bar measures 283.15 K even though a span of ten Celsius degrees is ten kelvins. Length conversion should apply only the factor, or reject offset units as length inputs.
- evidence: read
- severity: medium
- size: function
- cause: point conversion used for a length
- confidence: sure

## Step snapping can round the wrong way when an origin makes the scaled integers unsafe
- where: packages/quantity/src/spin.ts:44 (stepsFrom)
- scenario: Call snapToStep(10.5, 1, 1e-15). The value is below the midpoint between origin + 10 and origin + 11, but at decimal scale 10^15 the subtraction of the single origin tick rounds back to 10500000000000000. The result snaps up to the eleventh step instead of down to the tenth.
- evidence: read
- severity: low
- size: function
- cause: decimal place cap does not ensure safe integer arithmetic
- confidence: sure

## A tight division by a scientific-notation number fails to parse
- where: packages/quantity/src/unitExpr.ts:53 (tokenize)
- scenario: Resolve '4/2e3'. The fraction matcher consumes '4/2' and treats 'e' as a unit, then the remaining bare '3' makes the parser throw. The denominator has no unit and the expression should resolve to 0.002, as '4 / 2e3' does.
- evidence: read
- severity: medium
- size: function
- cause: fraction lookahead mistakes exponent markers for unit suffixes
- confidence: sure

## A cycle on a stored expression's left side grows the resolver's stack array without limit
- where: packages/quantity/src/unitExpr.ts:203 (resolveNode)
- scenario: Construct an add node with two literal children, then assign the node itself to its left property when wiring the expression graph. resolveUnitExpr repeatedly pushes that node into spine until memory or array capacity runs out. It should reject the cyclic expression, as the depth check already does for a corresponding cycle through the right child.
- evidence: read
- severity: low
- size: function
- cause: iterative left-spine traversal has no cycle detection
- confidence: sure

## An exponent-shaped custom unit name is silently parsed as a power of ten
- where: packages/quantity/src/unitExpr.ts:27 (tokenize)
- scenario: Give the parser a custom unit system with a unit named 'E3' and factor 2. '1 E3' resolves to 2, but '1E3' resolves to the bare number 1000 because the number match consumes the entire name. The documented support for a system's unit names containing digits does not apply when the unit starts with an exponent marker.
- evidence: read
- severity: low
- size: function
- cause: exponent tokenization preempts registered unit suffixes
- confidence: sure

## Decimal formatting can turn a finite value into the string Infinity
- where: packages/quantity/src/units.ts:140 (formatUnit)
- scenario: Call formatUnit(1e210, 'px', PIXELS, { places: 100 }). The requested precision is explicitly accepted and the finite value needs no rounding, but the intermediate decimal shift overflows to Infinity and the function returns 'Infinitypx' instead of a finite exponential representation.
- evidence: read
- severity: low
- size: function
- cause: decimal rounding overflows an intermediate exponent shift
- confidence: sure

## Formatting an affine unit can round a decimal half down
- where: packages/quantity/src/units.ts:140 (formatUnit)
- scenario: Format 274.155 K as degC with factor 1, offset 273.15, and default precision. The intended display value is 1.005 and the documented decimal rounding gives '1.01degC', but binary subtraction produces 1.0049999999999955 and the result is '1degC'.
- evidence: read
- severity: low
- size: function
- cause: affine conversion introduces binary noise before decimal rounding
- confidence: sure

## Converting a view back to the same scaled unit can change its raw value
- where: packages/quantity/src/view.ts:73 (QuantityView.to)
- scenario: In a meter-based system with dm factor 0.1, convert qty(tag(3, unit(), 'dm')).to('dm', system). The result's raw value is 3.0000000000000004 because it multiplies by 0.1 and divides by 0.1. Same-unit conversion should preserve the original value exactly.
- evidence: read
- severity: low
- size: line
- cause: identical factors are applied as separate operations
- confidence: sure

## Converting an alias-tagged view can make its own text unreadable
- where: packages/quantity/src/view.ts:84 (QuantityView.to)
- scenario: With base mm and entries mm: 1 and in: 25.4, start with qty(tag(1, unit(undefined, { accepts: { in: 1 } }), '″')). The view accepts its original text through the catalog alias. After conversion to mm it displays '25.4mm', but parsing that text returns NaN because the conversion checks for an exact '″' entry and never adds 'mm' to accepts.
- evidence: read
- severity: medium
- size: function
- cause: exact key check bypasses catalog spelling aliases
- confidence: sure

## Files read

packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 11 findings, files read: 7 -->
