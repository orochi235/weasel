## Reversing a stepped tone ramp changes the tone at its thresholds
- where: packages/quantity/src/tones.ts:51 (rescaledTones)
- scenario: Use red from 0 and blue from 10, then convert the display with the affine map x ↦ 100 − x. The original value 10 is blue. The converted value 90 is red because both converted stops start at 90 and the later stop wins. The mapped threshold should still be blue.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: design
- cause: reversing bands also needs to reverse seam inclusion
- confidence: sure

## Reversing a blended ramp changes its spoken band names between stops
- where: packages/quantity/src/tones.ts:49 (rescaledTones)
- scenario: Blend named red and blue stops at 0 and 10. A value of 2 speaks the red stop's name. After conversion by x ↦ 100 − x, 98 still has the corresponding mixed color but speaks the blue stop's name. The name should follow the same source value as the color.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: design
- cause: reversed interpolation inherits the opposite endpoint's metadata
- confidence: sure

## A scale bar can skip a length that exactly fits
- where: packages/quantity/src/scaleBar.ts:102 (longestNice)
- scenario: Draw a centimeter-based scene with a millimeter factor of 0.1 at 5,000 px per centimeter and set maxPx to 100. A 0.2 mm bar fits at 100 px, but dividing the fit of 0.02 cm by 0.1 yields 0.19999999999999998. The downward rung selection chooses 0.1 mm, so the caller gets a bar half the available width.
- evidence: read
- severity: medium
- size: function
- cause: downward rung selection happens before the base-unit rounding correction
- confidence: sure

## Scoped size resolution adds the offsets of the units and the enclosing scopes
- where: packages/quantity/src/scope.ts:64 (resolveScoped)
- scenario: Follow the scopesOf documentation to resolve a node's size. For the shifted scope in scope.test.ts with scale factor 2 and offset 100, a size of 10 inner millimeters resolves to 120 root units. Its endpoints 0 and 10 map to 100 and 120, so the size should be 20. A tagged size in an affine unit likewise adds the unit's origin before crossing the boundary.
- evidence: read
- severity: medium
- size: design
- cause: one scoped resolver serves both positions and spans with point arithmetic
- confidence: sure

## Formatting an infinity in a reversed unit gives it the wrong sign
- where: packages/quantity/src/units.ts:143 (formatUnit)
- scenario: Use the up/down unit system from tones.test.ts, with down equal to −1 up. Formatting positive infinity in down returns ∞, while resolving the same base quantity through QuantityView.to produces negative infinity. The displayed sign should follow the target unit.
- evidence: read
- severity: medium
- size: line
- cause: infinity is formatted before conversion
- confidence: sure

## A shadowed catalog spelling can still resolve through an older unit
- where: packages/quantity/src/units.ts:54 (withSpellings)
- scenario: Register a custom unit with symbol ″. The catalog now finds the custom unit by ″, as registerUnit promises. A table carrying only in still resolves ″ as inches because expanding in copies its old compact spelling into the table. The table should require the newly registered unit to resolve that spelling. systemNameOf performs the same stale alias match.
- evidence: read
- severity: low
- size: function
- cause: aliases are expanded without checking the active catalog owner
- confidence: sure

## Converting to the same unit can change the stored value
- where: packages/quantity/src/view.ts:73 (QuantityView.to)
- scenario: Convert a tagged 0.1 ft quantity to ft using IMPERIAL_INCHES. The declared exact same-unit conversion computes (0.1 × 12) / 12 and stores 0.10000000000000002. The same path can move tone thresholds and also runs when the target is an alias of the same system entry.
- evidence: read
- severity: low
- size: function
- cause: identity conversion multiplies and divides through the scale factor
- confidence: sure

## Reversing a tone range collapsed to a point swaps its colors
- where: packages/quantity/src/tones.ts:46 (rescaledTones)
- scenario: With rarityTones([10, 10]), a value of 9 is common. Convert it through the up/down unit system from tones.test.ts. The converted range is [−10, −10] and the converted value is −9, so placeOf sends it to the legendary end. Both positions describe the same amount and should keep the same tone.
- evidence: read
- severity: low
- size: design
- cause: equal endpoints cannot encode the range's direction
- confidence: sure

## A reversed length unit can produce a negative-width scale bar
- where: packages/quantity/src/scaleBar.ts:82 (spanOf)
- scenario: Using the up/down system from tones.test.ts, give a bar a single length of { value: 10, unit: 'down' } and set pxPerUnit to 2. Its width comes back as −20 pixels and its label as −10up. Ten down units have a span of ten up units and should produce a 20-pixel bar.
- evidence: read
- severity: low
- size: line
- cause: span conversion keeps the orientation sign
- confidence: sure

## An inward spin can skip the finite bound after the allowed infinities change
- where: packages/quantity/src/spin.ts:64 (spinKey)
- scenario: Spin a value with bounds 0 to 10, step 1, and endless set to both. Home gives −Infinity. Keep the controlled value while changing endless to max, then press ArrowUp. The first press gives 1 because track conversion projects −Infinity onto 0 before stepping. The documented behavior for a value already below the bound is to land on 0 first, as the finite spin path does.
- evidence: read
- severity: low
- size: function
- cause: track conversion clamps a disallowed infinity before the inward-bound check
- confidence: sure

## Files read

packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 10 findings, files read: 7 -->
