## Showing an empty quantity throws when its default names an unsupported unit
- where: packages/prefs-schema/src/quantity.ts:90 (prefQuantityShown)
- scenario: Declare a margin that defaults to { value: 1, unit: 'in' } with METRIC_MM, for example after changing a schema from imperial to metric. This declaration typechecks. When the prefs field is unset, prefQuantityShown calls unitScale on the default's unsupported unit and throws during rendering. The field should show an absent value in a usable unit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked default used to choose the display unit
- confidence: sure

## Clamping to a whole inch can store a quantity below its minimum
- where: packages/prefs-schema/src/quantity.ts:51 (quantityFromBase)
- scenario: With IMPERIAL_INCHES and min: 1, entering 0 ft through prefQuantityWith clamps to 1 in and stores 0.0833333333333 ft. Resolving that stored quantity gives 0.9999999999996 in, so a condition with atLeast: 1 fails even after repair. The stored value should meet the declared minimum. The same rounding in prefQuantityIn makes changing 1 in to ft change the measured value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rounding the converted amount before storing it
- confidence: sure

## A quantity alias can show the name of an unrelated unit
- where: packages/prefs-schema/src/quantity.ts:93 (prefQuantityShown)
- scenario: Use a unit system with base 'pt' and units { pt: 1, pica: 12, ft: 12 } for a scale drawing where 1 ft maps to 12 pt. A stored { value: 2, unit: 'foot' } resolves through ft but displays as 2 pica because pica has the same scale and occurs first. The unit picker should select ft, the catalog name that accepted foot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unit identity inferred from scale equality
- confidence: sure

## Quantity conditions compare values outside the bounds shown by the field
- where: packages/prefs-schema/src/kinds.ts:83 (quantity kind scalar)
- scenario: Render a PrefsForm for the documented metric margin with max: 100 and pass a persisted margin of 30 cm in values. The field displays 10 cm via prefQuantityShown, but a sibling with showIf: { path: 'margin', above: 100 } still appears. PrefsForm builds its judge with prefReader, which passes the 30 cm through, so scalar returns 300 mm. The condition should compare the displayed 100 mm.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/quantity.ts
- size: function
- cause: condition scalar bypasses quantity bounds
- confidence: sure

## The paint opacity option has different effects in menus and forms
- where: packages/prefs-schema/src/kinds.ts:44 (PrefPaint.alpha)
- scenario: Declare a solid paint leaf without alpha. The routing menu omits opacity, while the prefs form still offers it for the same leaf. The form discards the flag in paintFieldProps and the solid editor offers opacity independently. The documented option should determine whether both surfaces offer the control.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/prefField.tsx, packages/ui/src/components/Properties/ColorControls.tsx, packages/ui/src/components/PaintInput/PaintInput.tsx
- size: design
- cause: paint opacity option only reaches menu controls
- confidence: sure

## Paint defaults can be declared as a color string that the field reads as no paint
- where: packages/prefs-schema/src/kinds.ts:42 (PrefPaint)
- scenario: Declare a PrefPaint with default: '#ff0000', as when changing a color leaf to a paint leaf. The declaration typechecks because its fallback is unknown, but with nothing held the prefs field rejects the default through isPaint and displays no paint. The type should require a paint shape or the explicit null value, including supported custom paint shapes.
- evidence: read
- severity: low
- fix:
- size: design
- cause: paint value type accepts arbitrary defaults
- confidence: sure

## Files read

packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/kinds.ts
packages/prefs-schema/src/quantity.ts

<!-- done: 6 findings, files read: 4 -->
