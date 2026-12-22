## Reversed stepped ramps change the tone at every interior seam
- where: packages/quantity/src/tones.ts:44 (rescaledTones)
- scenario: Use the up/down conversion and cold/hot-style two-stop ramp exercised in tones.test.ts, with low at 0 and high at 10. The quantity at 10 is high before conversion. At −10 after conversion, both mapped starts are −10 and the last-start rule selects low. The value on the seam should still be high.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Reversing a half-open interval also reverses which endpoint it includes
- confidence: sure

## Reversed blends change the spoken tone between stops
- where: packages/quantity/src/tones.ts:49 (rescaledTones)
- scenario: For named blue/low and red/high stops at 0 and 10, with blend enabled, converting 2.5 from up to down preserves the mixed color. The selected name changes from low to high because the reversed search starts from the opposite stop. The conversion promises to preserve the tone, which includes the name used in speech.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Reversing interpolation stops also reverses the name lookup
- confidence: sure

## Default scale bars omit affine units from the span candidates
- where: packages/quantity/src/scaleBar.ts:62 (scaleBar)
- scenario: In a Kelvin system that also carries Fahrenheit with factor 5/9 and an offset, a 6 K screen allowance produces a 5 K default bar. A 10 °F span is about 5.56 K and fits. The documented default includes 1-2-5 lengths in every unit, and passing that same Fahrenheit span explicitly already uses its factor alone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Point offsets are used to exclude units from a length calculation
- confidence: sure

## An endless menu bound can trap the value at infinity
- where: packages/quantity/src/spin.ts:60 (spinKey)
- scenario: A menu number entry with min 0, step 1, endless max and no max can reach Infinity through End. Down and Page Down then both return Infinity, so its decrement controls cannot bring it back into the finite range. The endless track has no finite stop to step back from.
- evidence: read
- severity: medium
- fix: packages/quantity/src/endless.ts, packages/menu/src/numberValues.ts
- size: design
- cause: An endless end can be declared without a finite stepping anchor
- confidence: sure

## A registered exponent-like unit prefix can swallow a scientific-notation literal
- where: packages/quantity/src/unitExpr.ts:48 (namedExponent)
- scenario: Extend a metric system that carries m with a custom unit E3. The documented name precedence makes 1E3 a tagged value in E3. It also makes 1E3m fail because E3 is consumed and the remaining m cannot start a token, even though E3m is unregistered and 1E3m is a valid scientific-notation value of 1000 m.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Exponent disambiguation accepts a unit prefix without checking where the unit ends
- confidence: sure

## An adjacent tag starting with a digit can be consumed as part of the number
- where: packages/quantity/src/unitExpr.ts:111 (tokenize)
- scenario: In a system carrying the reciprocal-second unit 1/s, formatUnit can write a value of 5 as 51/s. The expression tokenizer takes 51 as the number and then treats / as division, failing on s. The parser promises that a supplied system lets a term use any name the system carries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Registered unit matching starts after the greedy numeric match
- confidence: sure

## Formatting a Celsius value at a decimal half can round down after conversion
- where: packages/quantity/src/units.ts:147 (formatUnit)
- scenario: With Kelvin as base and Celsius offset 273.15, formatUnit(274.155, 'degC', system) formats 1degC at its default two places. The decimal conversion is 1.005 °C and the stated half-away rule gives 1.01degC. Binary subtraction puts the result below the decimal midpoint before rounding sees it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Decimal half rounding is applied after lossy affine subtraction
- confidence: sure

## Converting a view to its current unit can change its stored value
- where: packages/quantity/src/view.ts:73 (QuantityView.to)
- scenario: qty(tag(0.1, unit(), 'ft')).to('ft', IMPERIAL_INCHES).value is 0.10000000000000002 because the expression multiplies by 12 and divides by 12. A same-unit conversion is documented as exact and should preserve the original number, including when the caller later uses it in a comparison.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Identity conversions still multiply and divide
- confidence: sure

## The scope-tree documentation routes sizes through a position conversion
- where: packages/quantity/src/scope.ts:90 (scopesOf)
- scenario: Following the scopesOf documentation for a 10 mm child width in a nested frame with scale { factor: 1, offset: 100 }, resolveScoped(10, scopesOf(child, root, tree)) yields 110. A width is 10 mm in the root too. The same result would be correct for a position, and lengthInRoot already distinguishes these two conversions.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The sizing guidance points both positions and lengths to resolveScoped
- confidence: sure

## Files read

packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 9 findings, files read: 7 -->
