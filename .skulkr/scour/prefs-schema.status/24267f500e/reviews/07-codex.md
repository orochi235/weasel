## Point lookup inside a collection can use conditions from the wrong union variant
- where: packages/prefs-schema/src/statusAt.ts:212 (ownerInside)
- scenario: A list item is a tagged union whose first variant hides a shared field `width` and whose second variant shows it. With row 0 holding the second variant, prefStatusAt at `rows.0.width` tests the concrete tag against the root reader and can select the second variant, but with no concrete tag or a judge saying both variants hold it returns the first variant's hidden status. The schema walk leaves the field available when variant marks disagree, and the per-entry walk shows the field for a row holding the second variant.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/status.ts
- size: design
- cause: first matching variant wins in point lookup
- confidence: sure

## A map wildcard can be consumed as part of a key when looking up a field absent from the schema
- where: packages/prefs-schema/src/statusAt.ts:204 (ownerInside)
- scenario: An object-valued map is gated by `enableIf: { path: 'rows.first.on', is: true }`, and declares `on` but has no field named `other`. A lookup of `rows.*.other` uses `*.other` as the entry key, since the suffix does not match an item field. It evaluates switch matching on a fictitious entry instead of answering for the last reached node, `rows.*`.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/holding.ts
- size: function
- cause: wildcard entry step passed through map key disambiguation
- confidence: sure

## List status lookup treats an array property as an entry
- where: packages/prefs-schema/src/statusAt.ts:203 (ownerInside)
- scenario: A visible, enabled list declares an item with `enableIf: { path: 'editing' }`, and editing is off. Looking up `rows.length` returns disabled because the item condition is applied to `length`. The schema's field resolver accepts numeric entry indices, and this path should stop at the enabled list.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/statusAt.ts
- size: line
- cause: list steps are unvalidated
- confidence: sure

## The fixture rejects valid dotted-tag union values and generates invalid ones
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:192 (admits), packages/prefs-schema/src/testing/pbt.fixture.ts:239 (valueOf)
- scenario: A union tagged by `paint.type` holds `{ paint: { type: 'radial' }, radius: 4 }` and defaults to linear. The fixture rejects that radial value because it looks for a literal `'paint.type'` property. Its generator then emits that literal property, which production lookup cannot read as the variant tag.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/testing/pbt.fixture.ts
- size: function
- cause: fixture treats dotted tag as literal key
- confidence: sure

## The fixture skips validation and generates flat keys for dotted object fields
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:204 (fieldsAdmit), packages/prefs-schema/src/testing/pbt.fixture.ts:250 (fieldsOf)
- scenario: An object declares the number field `nib.angle`. The fixture accepts `{ nib: { angle: 'wrong' } }` because it looks for an own key named `'nib.angle'`. It generates `{ 'nib.angle': 10 }` rather than exercising a stored angle that the schema reads.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/testing/pbt.fixture.ts
- size: function
- cause: fixture bypasses object field path helpers
- confidence: sure

## A rounded unit displays different numbers through its formatter and conversion
- where: packages/prefs-schema/src/unit.ts:143 (resolvePrefUnit)
- scenario: Resolve `{ scale: 1, places: 2 }` and show stored `1.005`. The numeric control initialized through `toDisplay` gets `1`, while `format` renders `1.01` for the same value. Both are display paths for the same fixed precision.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/unit.ts
- size: function
- cause: binary toFixed rounding differs from decimal formatter rounding
- confidence: sure

## Own conversion methods lose their receiver in the fallback formatter
- where: packages/prefs-schema/src/unit.ts:117 (methodOf)
- scenario: A function unit is an object literal with a `factor` property and `toDisplay(stored) { return stored / this.factor; }`, paired with the inverse method and no custom format. The resolved unit converts correctly when called as a method, but calling its `format(10)` throws because the fallback invokes the unbound conversion. The formatter should use the same conversion and receiver.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/unit.ts
- size: line
- cause: binding is skipped for own methods
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts

<!-- done: 7 findings, files read: 5 -->
