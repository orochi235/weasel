## A clamped quantity can still compare above its maximum
- where: packages/prefs-schema/src/quantity.ts:51 (quantityFromBase)
- scenario: Use IMPERIAL_INCHES with a max of 1 inch and hold 1 yard. Repair clamps to 1 inch, then rounds the yard representation to 0.0277777777778 yd. The registered condition scalar resolves that to 1.0000000000008 inches, so an `above: 1` condition can pass even after repair. The value should compare at the bound.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/kinds.ts
- size: function
- cause: rounding after clamping without enforcing the bound on the comparison value
- confidence: sure

## A recognized unit spelling can appear as a different unit with the same scale
- where: packages/prefs-schema/src/quantity.ts:93 (prefQuantityShown)
- scenario: Define an imperial system with `{ in: 1, tile: 12, ft: 12 }` and hold `{ value: 2, unit: 'foot' }`. The catalog resolves “foot” through `ft`, but the field selects `tile` because it is the first matching scale. Editing the number through `prefQuantityWith` then stores it as tiles. The field should select `ft` and keep the measurement in feet.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: matching unit identity by scale
- confidence: sure

## A mismatched default unit crashes quantity field rendering
- where: packages/prefs-schema/src/quantity.ts:90 (prefQuantityShown)
- scenario: Change the README's metric margin example to IMPERIAL_INCHES while leaving the default tagged `mm`. The builder accepts both arguments. When the field is unset or mixed, the UI calls `prefQuantityShown` with undefined. It looks up the incompatible default unit and throws before returning a field with an empty value and usable unit options.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fallback default bypasses unit validation
- confidence: sure

## A quantity leaf with an incomplete unit table passes the renderer's schema check
- where: packages/prefs-schema/src/kinds.ts:79 (quantity kind registration)
- scenario: A data-authored leaf `{ kind: 'quantity', name: 'Margin', description: '', default: 12, units: { base: 'mm' } }` is assignable to `PrefLeaf` through `PrefCustom`. The quantity kind reports that it lacks no fields, so the prefs renderer calls `prefQuantityShown`. Unit lookup reads the absent conversion table and throws. The renderer should take its existing missing-field path for this leaf.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: required-field predicate checks only objectness
- confidence: sure

## The quantity write helper can return a value that repair rejects
- where: packages/prefs-schema/src/quantity.ts:112 (prefQuantityWith)
- scenario: A custom quantity control uses the quantity README's `parseAs('never', withInfinity(unit('ms'), 'never'))` to edit a timeout with a finite default and a maximum of 60,000 ms. Passing the parsed Infinity to `prefQuantityWith` returns Infinity, because the helper returns the input when validation fails. A subsequent `prefQuantityShown` shows an empty value and repair returns the default. The caller should receive a value within the declared bounds or an explicit rejection.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: write fallback returns a value the quantity validator rejects
- confidence: sure

## Files read

packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/kinds.ts
packages/prefs-schema/src/quantity.ts

<!-- done: 5 findings, files read: 4 -->
