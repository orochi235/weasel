## Quantity repair can return a value that still exceeds the maximum
- where: packages/prefs-schema/src/quantity.ts:51 (quantityFromBase)
- scenario: A quantity bounded to 10 inches and stored as 1 yard is repaired to 0.277777777778 yd. Resolving that value gives 10.000000000008 inches, so the repaired value still violates max and can satisfy a condition asking whether it is above 10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rounding the inverse conversion without checking the bound in base units
- confidence: sure

## The displayed unit can use a different name from the unit the caller supplied
- where: packages/prefs-schema/src/quantity.ts:93 (prefQuantityShown)
- scenario: In an imperial system with base 'in' and units { in: 1, tile: 12, ft: 12 }, a stored value in the catalog spelling 'foot' shows as 'tile' instead of 'ft'. The quantity editor then writes 'tile' on the next numeric edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inferring a catalog alias from the conversion scale instead of its name
- confidence: sure

## An unsupported default unit crashes a quantity control
- where: packages/prefs-schema/src/quantity.ts:90 (prefQuantityShown)
- scenario: A typechecked quantity declaration uses a default of { value: 12, unit: 'in' } with METRIC_MM, for example after switching a schema from imperial to metric. Opening the quantity field with no stored value throws from unitScale. The field should be able to render with the system's base unit when the default cannot be read.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked default after validating the held value
- confidence: sure

## Quantity conditions compare past the bounds that the control applies
- where: packages/prefs-schema/src/kinds.ts:83 (quantity kind scalar)
- scenario: Tighten the maximum of a margin preference from 100 mm to 50 mm with 8 cm still stored. The quantity control displays 5 cm, but a condition using prefJudge with prefReader over those values still sees 80 mm and passes an above-50 test.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the condition scalar converts the raw value without applying the quantity bounds
- confidence: sure

## A paint preference accepts a scalar default that its control cannot render
- where: packages/prefs-schema/src/kinds.ts:42 (PrefPaint)
- scenario: Declare a PrefPaint with default '#336699', carrying over the default when changing a color preference to a whole-paint preference. Typechecking succeeds. repairPrefValue returns that string when nothing is stored, and paintFieldProps shows no paint because isPaint rejects the string. The declaration should require a paint value such as { color: '#336699' }, or explicit null.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the declared value and default are unknown
- confidence: sure

## Paint preferences expose an opacity option that their renderer ignores
- where: packages/prefs-schema/src/kinds.ts:44 (PrefPaint.alpha)
- scenario: Set alpha: true on a solid paint preference to request an opacity control alongside its color. paintFieldProps returns the same paint control props as when alpha is omitted, so the option cannot make the promised control appear.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/prefField.tsx, packages/ui/src/components/Properties/fieldTypes.ts
- size: design
- cause: the renderer never reads the declared option
- confidence: sure

## Files read

packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/kinds.ts
packages/prefs-schema/src/quantity.ts

<!-- done: 6 findings, files read: 4 -->
