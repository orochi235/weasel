## Number builders preserve a clearable flag their return type rules out
- where: packages/prefs-schema/src/build.ts:55 (pref.number)
- scenario: Reuse the options of an existing clearable numeric field by passing that field as rest when building another numeric field with a numeric default. Its shared fields satisfy the rest constraint and the builder copies clearable: true. The returned type promises clearable?: false, so the generated field can be cleared at runtime while callers see a non-clearable field.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/build.ts
- size: design
- cause: rest copies a storage flag excluded from both the constraint and result
- confidence: sure

## Extra test metadata makes a false value pass a presence condition
- where: packages/prefs-schema/src/condition.ts:120 (testHolds)
- scenario: Keep a display label alongside a condition in a variable such as const ready = { path: 'ready', label: 'Ready' }, then assign ready to showIf. Structural assignment accepts it. With ready false, the evaluator counts label as an operator and returns true, whereas the documented operator-free test should return false. isPrefCondition also rejects the same object, so the validator and evaluator disagree.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/condition.ts
- size: function
- cause: operator detection counts arbitrary enumerable keys
- confidence: sure

## A decreasing logarithmic unit can return reversed slider bounds
- where: packages/prefs-schema/src/helpers.ts:60 (decreasing)
- scenario: Draw a slider for a normalized gain from 0 to 1, default 0 (muted), with no explicit step, displaying attenuation as -20 * Math.log10(gain). Zero correctly converts to positive infinity. Every direction probe compares the same two endpoints, so the helper overlooks the decreasing conversion and returns min: Infinity and max: 0. The shown lower bound should be 0 and the upper bound should be Infinity.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/helpers.ts
- size: function
- cause: direction detection discards ordered pairs with an infinite endpoint
- confidence: sure

## Two section rows can silently claim the same value path
- where: packages/prefs-schema/src/helpers.ts:128 (prefSectionLeaves)
- scenario: Compose a property schema from a Transform section and a Style section, each with a width member for a different setting. The flattened walk returns both at width and prefLeafAt returns only the first. Both rows address the same stored value, so editing one can overwrite the other. Reject the duplicate flattened path, as a section heading adds no namespace.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/helpers.ts
- size: function
- cause: section flattening does not enforce unique leaf paths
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
<!-- done: 4 findings, files read: 10 -->
