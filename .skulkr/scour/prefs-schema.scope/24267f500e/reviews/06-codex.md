## A malformed built-in enum passes the schema type and throws during repair
- where: packages/prefs-schema/src/schema.ts:382 (PrefLeaf)
- scenario: Supply a raw schema child `{ kind: 'enum', name: 'Mode', description: '', default: 'light' }` without `options`. TypeScript accepts it through `PrefCustom`. Reading a persisted value reaches the built-in enum branch and calls `some` on missing options instead of rejecting the malformed declaration at the type boundary.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: custom kind type overlaps built-in discriminants
- confidence: sure

## Union repair can remove the active variant or change it on read
- where: packages/prefs-schema/src/repair.ts:63 (repairPrefValue)
- scenario: A union tagged by `type` has a `box` variant whose children include an enum for `type` with default `round` and only that option. Repairing `{ type: 'box', width: 3 }` selects the box schema and then rewrites the tag to `round`, leaving box fields under another tag. A tag determines the variant and should survive repair of that variant's fields.
- evidence: read
- severity: low
- fix:
- size: function
- cause: discriminator passed through ordinary field repair
- confidence: sure

## Sparse lists pass the minimum length check with missing items
- where: packages/prefs-schema/src/repair.ts:122 (repairList)
- scenario: An in-memory list of three numbers has a hole after a slot was deleted. With `minItems: 3`, repair keeps the length-three array with the hole because `map` and `every` skip it. Reading the slot still gives undefined instead of the item fallback that an explicit undefined entry receives.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sparse array iteration skips absent indices
- confidence: sure

## Proposed scope values bypass preference repair
- where: packages/prefs-schema/src/scope.ts:101 (prefScopeOptionValue)
- scenario: A number pref proposes 120 for its dark override. A schema update lowers the maximum to 100 while keeping the proposal. With no dark value stored, the store reads 120, but with 120 stored explicitly it reads 100. The implicit member should obey the same bounds as an explicit one.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs-schema/src/scopeSpec.ts
- size: function
- cause: proposed values enter after member repair
- confidence: sure

## Nested weight products overflow before the blend can scale them
- where: packages/prefs-schema/src/scope.ts:124 (weighScope)
- scenario: An outer shared branch has weight 1e200, and its inner number alternatives 0 and 100 have weights 1e200 and 2e200. Both products become Infinity and the store reads 50 because its blend gives all infinite members equal weight. The finite input weights express a 1:2 ratio, which yields about 66.67.
- evidence: read
- severity: low
- fix: packages/prefs/src/blend.ts
- size: function
- cause: raw multiplication before weight normalization
- confidence: sure

## First edit of a nested proposed override discards its other values
- where: packages/prefs-schema/src/scope.ts:175 (writeDeclared)
- scenario: A number is scoped by mode then density. Its dark override proposes `{ $by: 'density', $in: { compact: 3, roomy: 8 } }`, with nothing stored for dark. Writing 4 under dark and compact reads only the stored dark member when deciding whether to write into density. It replaces the whole proposal, so dark and roomy becomes 4 instead of staying 8.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested write inspects stored member only
- confidence: sure

## An unset selector can select an option literally named undefined
- where: packages/prefs-schema/src/scope.ts:81 (selectionWeights)
- scenario: A plain enum selector uses an undefined default and includes the literal option string `'undefined'`. The store's selection snapshot includes the selector with value undefined. The computed property converts that value to the string key, so a dependent pref reads that option's own member instead of the shared member that a direct scope read returns with no option selected.
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: undefined selector coerced to an option key
- confidence: sure

## Conditions lose sibling fields when an encoded child lives under a scalar-backed object
- where: packages/prefs-schema/src/shown.ts:43 (prefShownReader)
- scenario: An object pref stores a scalar width of 3 and lifts it to `{ width: 3, dash: [3, 3] }`. An encoded dash enum reads the width from its siblings to classify the pattern. The condition reader gets the lifted dash array from `prefReader`, but supplies undefined for siblings because the parent read still returns 3. A condition for the displayed dash style therefore fails even though the encoding recognizes it when given the lifted object.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts
- size: function
- cause: decoder skips the parent object's scalar lift
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 8 findings, files read: 7 -->
