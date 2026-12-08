## Incomplete gradient records survive preference repair
- where: packages/prefs-schema/src/repair.ts:51 (repairPrefValue)
- scenario: A stored paint `{ kind: 'linear-gradient' }` survives repair even though it has no endpoints or stops. Opening its gradient editor can reach `stops.map` with undefined. The paint pref should fall back to its default.
- evidence: read
- severity: medium
- fix: packages/paint/src/isPaint.ts
- size: function
- cause: paint guard accepts any string kind without checking the payload
- confidence: sure

## List repair leaves sparse numeric entries undefined
- where: packages/prefs-schema/src/repair.ts:124 (repairList)
- scenario: A caller passes `[, 4]` to repair a list of numbers whose item default is 10. Both map and every skip the hole, so repair returns the original array and reading index zero yields undefined. Applying the item repair at that index yields 10, as it would for an explicit undefined entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array iteration skips holes
- confidence: sure

## Proposed option values bypass scoped value repair
- where: packages/prefs-schema/src/scope.ts:101 (prefScopeOptionValue)
- scenario: Declare a numeric pref with max 100 and a closed selector with `{ dark: 500 }` as its proposed values. An unwritten dark option reads 500. The same value in the dark member of `defaultScope`, or written by the caller for dark, reads as 100. Proposed values need to go through the same repair as other scoped defaults.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: fallback values are obtained from the declaration after stored members are repaired
- confidence: sure

## The first scoped edit can change an untouched option's migrated value
- where: packages/prefs-schema/src/scope.ts:167 (writeDeclared)
- scenario: A pref has a previously stored scalar 10. A new schema scopes it by mode with `{ light: 3 }` as the closed override list. Light initially still reads 10. Writing 20 in dark creates a shared member but leaves light's own member missing, so light now reads 3. The documented migration promises the first write changes only the value being written.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: converting a scalar activates proposed values that were bypassed before conversion
- confidence: sure

## Finite weights lose their relative shares when nested products overflow
- where: packages/prefs-schema/src/scope.ts:124 (weighScope)
- scenario: Give an outer branch weight `1e200` and its two inner options weights `1e200` and `3e200`. If those options hold 0 and 100, both products become Infinity and the store folds them at equal weight, returning 50 instead of 75.
- evidence: read
- severity: low
- fix: packages/prefs/src/blend.ts
- size: function
- cause: raw multiplication precedes normalization
- confidence: sure

## Adding a closed override to an existing leaf can leave the lookup open
- where: packages/prefs-schema/src/scopeSpec.ts:39 (prefOverridesLookup)
- scenario: An app reads a leaf with an open mode scope, adds `overrides: ['dark']` on that scope spec, then opens a fresh store over the same leaf object. The direct lookup reports the new closed list, but the cached lookup still returns undefined. Light can retain an own value when it should now read the shared value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lookup availability is cached by leaf identity
- confidence: sure

## The open leaf type admits incomplete built-in enum declarations
- where: packages/prefs-schema/src/schema.ts:249 (PrefCustom)
- scenario: A plain schema author declares `{ kind: 'enum', name: 'Mode', description: '', default: 'dark' }` as a child and omits options. It satisfies the custom arm of PrefLeaf, even though enum is reserved. The renderer treats it as built-in and throws on `leaf.options.map`. The declaration should be rejected or diagnosed before dispatch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/prefField.tsx
- size: design
- cause: custom leaf kind overlaps every reserved built-in discriminant
- confidence: sure

## The scope API documentation promises reader operations that were removed
- where: packages/prefs-schema/src/schema.ts:108 (PrefBase.scopes)
- scenario: An app author follows the public field documentation and expects an open scope to start with one plain value that the reader can split and join. The store starts it with an empty scope per selector and has no reader split or join operations.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation still describes the previous reader-driven scope model
- confidence: sure

## A proposed scoped value can send option resolution back to itself
- where: packages/prefs-schema/src/scope.ts:124 (weighScope)
- scenario: A closed mode selector proposes `{ $by: 'mode', $in: {} }` for dark. On the first dark read, the empty stored scope returns that proposal. The proposal has no own dark member, so it returns itself through the same override lookup. The weighted store read overflows the call stack and the plain prefScopeValue resolver loops. A repeated selector on the active path should be rejected as it is for stored scope members.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive option resolution has no repeated-selector guard for proposals
- confidence: sure

## Compound repair drops validator changes between signed zeroes
- where: packages/prefs-schema/src/repair.ts:86 (repairFields)
- scenario: A custom number validator canonicalizes negative zero to positive zero. A bare leaf returns positive zero as requested. The same leaf inside an object, map, or list retains negative zero because the compound repair sees both zeroes as equal. An app computing a reciprocal still gets negative infinity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strict equality is used to decide whether to retain the original compound value
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 10 findings, files read: 7 -->
