## A quantity condition can compare a value the field cannot show
- where: packages/prefs-schema/src/kinds.ts:83 (quantity scalar)
- scenario: With the documented margin schema and its 100 mm maximum, pass stored `{ value: 20, unit: 'cm' }` to `prefReader` and use `prefJudge` with `{ path: 'margin', above: 100 }`. The reader passes the raw value through and the scalar returns 200, so the condition holds while `prefQuantityShown` shows 10 cm. The condition should compare the same bounded quantity the field shows.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/quantity.ts
- size: function
- cause: condition conversion bypasses quantity repair
- confidence: sure

## A quantity schema with a missing base entry passes validation and crashes rendering
- where: packages/prefs-schema/src/kinds.ts:79 (quantity units requirement)
- scenario: In the schema editor, rename the quantity's base from `mm` to `cm` after removing the `cm` row from its independently editable units map. `prefLeafLacks` accepts the outer object, so the quantity field proceeds. For a bare stored value, `prefQuantityShown` asks `unitScale` for `cm` and throws. The schema should identify the invalid units and show its incomplete-leaf placeholder.
- evidence: read
- severity: medium
- size: function
- cause: units validation only checks the outer object
- confidence: sure

## An obsolete default unit crashes a quantity field with no readable value
- where: packages/prefs-schema/src/quantity.ts:89 (prefQuantityShown)
- scenario: Declare the documented metric margin with a tagged `mm` default, then change the schema to `IMPERIAL_INCHES` and open the quantity editor with its previous metric value or with an unset property. The held value is rejected, but the obsolete default tag is looked up without validation, so rendering throws. The field should remain editable in a unit its current system carries.
- evidence: read
- severity: medium
- size: function
- cause: default unit lookup bypasses validation
- confidence: sure

## Changing units can break an exact condition without editing the amount
- where: packages/prefs-schema/src/quantity.ts:68 (prefQuantityIn)
- scenario: With `IMPERIAL_INCHES`, switch a 1 in value to feet using the quantity control. The stored amount becomes `0.0833333333333` ft, which resolves to `0.9999999999996` in. A documented numeric condition `is: 1` stops holding after a unit-only edit. The same rounding in `quantityFromBase` lets a value clamped to a 1 in minimum resolve below that minimum.
- evidence: read
- severity: low
- size: function
- cause: conversion rounds values before they are stored
- confidence: sure

## A catalog spelling can select an unrelated same-scale unit in the picker
- where: packages/prefs-schema/src/quantity.ts:93 (prefQuantityShown)
- scenario: Extend the documented imperial system with a custom `span` of 12 in before the `ft` key. A saved quantity tagged `foot` resolves through the catalog to `ft`, but the picker displays `span` because it is the first unit with that scale. It should show `ft`, the system name of the saved spelling.
- evidence: read
- severity: low
- size: line
- cause: alias matching uses scale equality
- confidence: sure

## The color leaf documents a canonical hex format that repair does not enforce
- where: packages/prefs-schema/src/kinds.ts:25 (PrefColor)
- scenario: Repair a color preference with stored `red` or `rgba(255, 0, 0, 0.5)`. Both strings are returned verbatim by the registered check, although a reader following the documented `#rrggbb` or `#rrggbbaa` contract will interpret them as hex. The declaration should describe the CSS color strings the leaf actually preserves.
- evidence: read
- severity: low
- size: line
- cause: hex-only documentation for a CSS color validator
- confidence: sure

## A zero unit scale can turn a normal edit into a nonfinite stored quantity
- where: packages/prefs-schema/src/quantity.ts:51 (quantityFromBase)
- scenario: Set a secondary unit's Worth to 0 in the quantity schema editor, which exposes it as an unrestricted number, and give the quantity a minimum of 1 base unit. Entering 2 in the secondary unit resolves to 0, then clamping divides 1 by 0 and returns a tagged Infinity. Repair rejects that same result on the next read. The schema should reject a scale that cannot convert back from the base.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/kinds.ts
- size: function
- cause: inverse conversion assumes a nonzero scale
- confidence: sure

## The paint leaf type accepts defaults its own control cannot display
- where: packages/prefs-schema/src/kinds.ts:42 (PrefPaint)
- scenario: The paint fixture in `packages/prefs-schema/src/paths.test.ts` declares a paint leaf with a `'#000'` default. That value typechecks because the default is `unknown`. If used as a field, the paint editor rejects the string on both the held and default paths and shows no paint. The declaration should require a paint object or null, including a shape for registered paint kinds.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/paths.test.ts
- size: design
- cause: the default type is broader than the paint predicate
- confidence: sure

## Files read

packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/kinds.ts
packages/prefs-schema/src/quantity.ts

<!-- done: 8 findings, files read: 4 -->
