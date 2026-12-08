## Repair leaves holes in stored lists of typed items
- where: packages/prefs-schema/src/repair.ts:124 (repairList)
- scenario: A caller sets a number-list pref to an array with a hole, such as `[1, , 3]`, with item default `10`. Both `map` and `every` skip the hole, so an immediate read still yields `undefined` at index 1. JSON storage writes that slot as `null`, so the same pref reads `10` there after reload. The slot should read as the item default both times.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sparse-array iteration skips item repair
- confidence: sure

## Malformed stored gradients pass repair and crash the paint field
- where: packages/prefs-schema/src/repair.ts:51 (repairPrefValue)
- scenario: A paint preference reads `{"kind":"linear-gradient"}` from storage after a partial write or schema change. The kind string alone passes `isPaint`, so the preferences field forwards the value to `paintPreviewCss`, which dereferences the missing endpoints. Repair should fall back to the leaf's default for this malformed built-in paint.
- evidence: read
- severity: medium
- fix: packages/paint/src/isPaint.ts
- size: function
- cause: tag presence substitutes for built-in paint shape validation
- confidence: sure

## The scope declaration docs tell readers they can split and join values
- where: packages/prefs-schema/src/schema.ts:108 (PrefBase.scopes)
- scenario: An app author following this comment expects an open selector to let a reader split or join a preference. An open selector only controls whether named writes can keep individual values; the schema declaration controls the split, and the read API only resolves it. The comment also contradicts the declaration-only rule in `PrefScopeSpec`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale documentation from reader-controlled scopes
- confidence: sure

## Proposed scope members bypass preference repair
- where: packages/prefs-schema/src/scope.ts:101 (prefScopeOptionValue)
- scenario: A scoped number pref proposes `{dark: 80}` through its override record. A schema revision lowers the maximum to 50. A stored dark override of 80 reads as 50 through `repairScope`, but an unwritten dark override still reads as 80, because the proposed member is inserted during resolution after the repair pass. The proposed value should obey the same current bound.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: design
- cause: override defaults enter the read after member repair
- confidence: sure

## Nested scope products can turn unequal finite weights into ties
- where: packages/prefs-schema/src/scope.ts:124 (weighScope)
- scenario: Give an outer scope a shared inner scope, assign the outer option weight `1e200`, and give the inner values 0 and 100 weights `1e200` and `2e200`. Both products become `Infinity`, so the number blend treats them as equal and returns 50 instead of roughly 66.67. Inputs can be unnormalized and all supplied weights are finite.
- evidence: read
- severity: low
- fix: packages/prefs/src/blend.ts
- size: design
- cause: unscaled multiplication before blend normalization
- confidence: sure

## Conditions decode a lifted object's field without its lifted siblings
- where: packages/prefs-schema/src/shown.ts:43 (prefShownReader)
- scenario: A scalar-backed stroke object lifts `3` to `{width: 3, dash: [3, 3]}`, and the dash enum recognizes a preset by comparing its lengths with the sibling width. With `prefJudge` over `prefReader`, the condition receives the lifted dash array, but the sibling lookup reads the original scalar and passes `undefined` to the encoding. The condition can reject the preset even though it has the matching dash and width.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts, packages/prefs-schema/src/judge.ts
- size: design
- cause: field and sibling reads use different object representations
- confidence: sure

## Icon field docs describe names that the schema's types reject
- where: packages/prefs-schema/src/schema.ts:83 (PrefBase.icon), packages/prefs-schema/src/schema.ts:207 (PrefEnumBase.options)
- scenario: A consumer supplies the glyph name `'group'` to a leaf or enum option as the descriptions suggest. Both fields require an `IconSpec`, and `schemaIcon.typetest.ts` explicitly checks that a bare name fails. The descriptions should tell the consumer to supply an icon reference or composite.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon docs predate the typed icon specification
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 7 findings, files read: 7 -->
