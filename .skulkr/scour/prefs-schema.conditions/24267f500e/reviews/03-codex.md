## Enum shorthand leaves the first letter lowercase for supplementary-plane alphabets
- where: packages/prefs-schema/src/build.ts:17 (labeled)
- scenario: `pref.enum('Language', '𐐨', ['𐐨'])` builds a label of `𐐨` instead of the promised uppercase-initial `𐐀`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: capitalization operates on one UTF-16 code unit
- confidence: sure

## The condition validator accepts missing operands in a sparse array
- where: packages/prefs-schema/src/condition.ts:94 (isPrefCondition)
- scenario: An app builds a dynamic rule as `{ all: new Array(1) }` before filling its operand. The validator accepts it as well formed and the evaluator returns true, potentially showing or enabling the guarded control. That array has one missing operand and should fail validation. A sparse `in` array also bypasses the value check in `formOf`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array predicates skip holes
- confidence: sure

## A self-referential condition crashes validation
- where: packages/prefs-schema/src/condition.ts:94 (isPrefCondition)
- scenario: A caller assembling a rule in memory accidentally puts the rule itself in its `all` array. Passing it to the exported validator, or opening a schema containing it through the group-condition resolver, recurses until a RangeError. The validator should reject a rule that has no finite condition tree.
- evidence: read
- severity: low
- fix: packages/prefs/src/conditionCheck.ts
- size: function
- cause: recursive validation has no cycle detection
- confidence: sure

## Resolving group conditions returns a type that still promises the removed fields
- where: packages/prefs-schema/src/groupConditions.ts:77 (resolvePrefGroupConditions)
- scenario: Resolve a schema declared with `as const satisfies PrefGroup` whose root has `showIf: { from: 'group', path: 'on' }`. The result type still guarantees `showIf.from` is the string literal `'group'`, so `resolved.showIf.from.toUpperCase()` typechecks and throws because the resolver deleted that property. Qualified paths on nested groups also retain their old literal types.
- evidence: read
- severity: low
- fix:
- size: design
- cause: transformed schema is cast to the exact input subtype
- confidence: sure

## A linear display offset can erase the slider step
- where: packages/prefs-schema/src/helpers.ts:39 (prefDisplayBounds)
- scenario: A field stores absolute timestamps in milliseconds and shows time relative to an epoch, with `unit: { scale: 1, offset: 1700000000000 }` and `step: 0.0001`. Both converted sample points round to the same number, so the reported step is zero instead of 0.0001, even though near the actual values at the epoch the display can represent the step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: linear step is computed by subtracting two offset points
- confidence: sure

## A decreasing reciprocal conversion leaves slider bounds reversed
- where: packages/prefs-schema/src/helpers.ts:59 (decreasing)
- scenario: A frequency field with `min: 0`, `max: 100`, `default: 0` and reciprocal conversion `toDisplay: n => 1 / n` can show the period of a stopped oscillator as infinity. Every direction probe starts at zero and yields an infinite difference, so the code reports display bounds `min: Infinity, max: 0.01` instead of `min: 0.01, max: Infinity`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: monotonicity probes discard ordered infinite endpoints
- confidence: sure

## Nesting a dotted value record mutates an object supplied by the caller
- where: packages/prefs-schema/src/helpers.ts:254 (nestPrefValues)
- scenario: Nest `{ a: { x: 1 }, 'a.y': 2 }`, for example when combining a complete configuration object with a dotted override. The first entry puts the original object into the result by reference, then the second adds `y` to that original object. If it was frozen, the same otherwise valid override throws. Nesting should build the merged tree without modifying the input values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: later path writes descend into an earlier input object by reference
- confidence: sure

## Rounding a display bound can place it outside the stored range
- where: packages/prefs-schema/src/helpers.ts:83 (shownBound)
- scenario: A number with `min: 0.10000000001`, `max: 1`, and `unit: { scale: 1, places: 1 }` reports a display minimum of 0.1. Converting the slider endpoint back stores 0.1, below the declared minimum. The first allowed display tick is 0.2. A maximum just below a tick has the corresponding problem.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed quotient rounding discards real differences before directed rounding
- confidence: sure

## Files read

packages/prefs-schema/src/action.ts
packages/prefs-schema/src/alias.ts
packages/prefs-schema/src/bounds.ts
packages/prefs-schema/src/build.ts
packages/prefs-schema/src/condition.ts
packages/prefs-schema/src/groupConditions.ts
packages/prefs-schema/src/groups.ts
packages/prefs-schema/src/helpers.ts

<!-- done: 8 findings, files read: 8 -->
