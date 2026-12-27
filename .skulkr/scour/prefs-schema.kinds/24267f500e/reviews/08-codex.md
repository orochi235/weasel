## Paint leaves expose an opacity option the paint field ignores
- where: packages/prefs-schema/src/kinds.ts:44 (PrefPaint)
- scenario: Declare a solid Fill leaf with alpha: false, then open it in a preferences form → the field receives the same props as it does with alpha: true, so the schema cannot control whether the opacity control is offered.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: paint field drops the leaf's alpha option
- confidence: sure

## Paint defaults accept values the preferences form cannot render
- where: packages/prefs-schema/src/kinds.ts:42 (PrefPaint)
- scenario: Set the default of a Fill paint leaf to '#fff', as paint fixtures in packages/prefs-schema/src/paths.test.ts and packages/prefs/src/store.scopeStored.test.ts do → it typechecks but opening the form without a saved override shows no paint because paintFieldProps rejects the string default. The leaf type should require a paint object or an allowed absent value.
- evidence: read
- severity: medium
- size: design
- cause: paint's value type is unknown
- confidence: sure

## Conditions compare quantities before the field applies their bounds
- where: packages/prefs-schema/src/kinds.ts:83 (quantity scalar)
- scenario: Pass a saved margin of 12 cm to prefReader for a quantity capped at 100 mm. A showIf test of above: 100 passes, while prefQuantityShown displays 10 cm and repairPrefValue reads 10 cm. The condition should compare the bounded quantity the field shows.
- evidence: read
- severity: medium
- size: line
- cause: scalar reads the raw quantity instead of applying quantityHeld
- confidence: sure

## Switching angle units can change whether an equality condition passes
- where: packages/prefs-schema/src/quantity.ts:68 (prefQuantityIn)
- scenario: With ANGLE_RADIANS, store 180 deg and switch the quantity field to rad. The conversion rounds the stored result to 3.14159265359, so a condition testing is: Math.PI no longer matches. The same half-turn expressed in radians should still satisfy the condition.
- evidence: read
- severity: medium
- size: function
- cause: unconditional significant-digit rounding of converted values
- confidence: sure

## Clamping a quantity can produce a value still above its maximum
- where: packages/prefs-schema/src/quantity.ts:51 (quantityFromBase)
- scenario: With ANGLE_RADIANS and max: 1, enter 60 deg. Repair clamps in radians and returns 57.2957795131 deg. resolveUnit reads that as greater than 1 rad, so the repaired value still exceeds its declared bound.
- evidence: read
- severity: low
- size: function
- cause: inverse conversion rounds to nearest even at an upper bound
- confidence: sure

## Showing a quantity with a stale default unit throws
- where: packages/prefs-schema/src/quantity.ts:89 (prefQuantityShown)
- scenario: A schema editor changes a quantity's unit table from millimeters to inches while its default still says mm, or removes the unit used by the default. With the field unset, quantityHeld can reject invalid held data, but prefQuantityShown uses the default tag unchecked and unitScale throws before the field can offer a valid replacement.
- evidence: read
- severity: medium
- size: function
- cause: fallback unit comes from an unchecked default
- confidence: sure

## Quantity controls reverse their minimum and maximum in descending units
- where: packages/prefs-schema/src/quantity.ts:102 (prefQuantityShown)
- scenario: Use the quantity schema editor's numeric unit scale to add a reversed coordinate unit worth -1 base unit, then show a value in that unit with base bounds 0 to 10. The control receives min: 0 and max: -10, although it should accept displayed values from -10 to 0.
- evidence: read
- severity: low
- size: function
- cause: bounds keep their original ordering under a descending conversion
- confidence: sure

## Files read

packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/kinds.ts
packages/prefs-schema/src/quantity.ts

<!-- done: 7 findings, files read: 4 -->
