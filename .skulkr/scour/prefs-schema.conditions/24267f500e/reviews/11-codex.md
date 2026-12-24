## Builders pass through clearability their return types exclude
- where: packages/prefs-schema/src/build.ts:55 (pref.number, pref.enum, pref.ramp)
- scenario: An app supplies `{ min: 0, clearable: true }` to `pref.number('Gap', 8, ...)` to let users clear a number. The generic options accept the extra field and the builder copies it, so the control can clear a value whose inferred leaf type promises `clearable?: false`. Enum and ramp calls likewise accept an options object combining a supported field such as `description` with `clearable: true`, yielding a clearable enum with a defined default that the enum schema type forbids. The builder should reject or accurately represent the options it copies.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/build.ts
- size: design
- cause: generic extra fields copied beyond the declared return shape
- confidence: sure

## Metadata on a typed bare condition makes it hold when the value is off
- where: packages/prefs-schema/src/condition.ts:120 (testHolds)
- scenario: An app reuses a named condition object such as `const gate = { path: 'enabled', label: 'Enabled' }` in a leaf's `showIf`. Structural assignment accepts it as a PrefCondition. With enabled false, the evaluator counts label as an operator, executes no comparison, and returns true. A bare test should use the set check, or the unsupported shape should be rejected consistently. The shape validator already rejects the same object.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/condition.ts
- size: function
- cause: arbitrary own keys counted as comparison operators
- confidence: sure

## Group resolution and schema lookup disagree on a section that retains children
- where: packages/prefs-schema/src/groupConditions.ts:40 (resolveNode)
- scenario: A caller adapts an existing group to a property section with `const section: PrefSection = { ...group, members: { enabled, detail } }`, where detail tests `{ from: 'group', path: 'enabled' }`. The extra children field survives the typed spread. Helpers such as prefLeafAt identify the node as a section from members, but the resolver walks children and leaves detail's group test unresolved. The resolver should agree with the schema walkers about which branch is live.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/groupConditions.ts
- size: line
- cause: opposite precedence for overlapping structural branch shapes
- confidence: sure

## Pruned subtrees still promise all of their original keys
- where: packages/prefs-schema/src/helpers.ts:220 (visiblePrefSubtree), packages/prefs-schema/src/helpers.ts:339 (filterPrefSubtree)
- scenario: Build a schema with `pref.group` containing a visible Grid and hidden Debug leaf. After `visiblePrefSubtree(schema, false)` returns a non-null group, `result.children.debug.name` typechecks and throws. Filtering the same schema for Grid has the same issue. The result types should reflect that keys can disappear, including nested object fields removed by visibility pruning.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/helpers.ts
- size: design
- cause: generic return type preserves keys removed by pruning
- confidence: sure

## A nested update turns a list value into an object
- where: packages/prefs-schema/src/helpers.ts:288 (writeAt)
- scenario: A flat value map for a surface supplies `{ items: ['draft', 'published'], 'items.0': 'review' }`. Nesting copies the items array with object spread before updating it, so items becomes an object with numeric keys. A list control then receives an object instead of the edited list. The copy should keep the array shape while leaving the original values untouched.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/helpers.ts
- size: line
- cause: object spread used to copy array branches
- confidence: sure

## Files read

packages/prefs-schema/src/action.ts
packages/prefs-schema/src/alias.ts
packages/prefs-schema/src/bounds.ts
packages/prefs-schema/src/build.ts
packages/prefs-schema/src/condition.ts
packages/prefs-schema/src/condition.typetest.ts
packages/prefs-schema/src/groupConditions.ts
packages/prefs-schema/src/groupConditions.typetest.ts
packages/prefs-schema/src/groups.ts
packages/prefs-schema/src/helpers.ts

<!-- done: 5 findings, files read: 10 -->
