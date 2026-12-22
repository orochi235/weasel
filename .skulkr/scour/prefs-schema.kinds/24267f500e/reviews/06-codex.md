## Conditions lose fields inside dotted map keys
- where: packages/prefs-schema/src/judge.ts:169 (entryAt)
- scenario: A map of objects holds an entry keyed `en.US` with `enabled: true`. A condition reading `regions.en.US.enabled` gets undefined even though schema lookup and status traversal identify the entry and its boolean field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: entry reader splits at the first dot independently of schema traversal
- confidence: sure

## Schema ordering can split the items for a stored key
- where: packages/prefs-schema/src/order.ts:35 (resolveOrder)
- scenario: Pass items with keys `a,b,a`, stored order `['a']`, and missing policy `schema`. The two stored `a` items initially form a group, then inserting `b` at index 1 splits that group despite the documented guarantee that a stored key puts its items together.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing-item insertion can land inside a stored bucket
- confidence: sure

## Dotted union tags are typed as literal object keys
- where: packages/prefs-schema/src/paths.ts:102 (PrefHeldValueOf)
- scenario: A union with literal tag `paint.type` and a `linear` variant stores `{ paint: { type: 'linear' } }`, as produced by `prefVariantDefault`. The inferred value type requires `{ 'paint.type': 'linear' }`, which the runtime variant lookup cannot recognize.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: tag mapped type skips the nesting used for dotted fields
- confidence: sure

## Clearing a missing nested field can delete its parent object
- where: packages/prefs-schema/src/object.ts:53 (withField)
- scenario: Clear `nib.angle` on an object holding `{ nib: {} }`. The field was already absent, but the write returns `{}` and erases the existing `nib` object. The documented no-op applies when the value holds no such field.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pruning checks emptiness without checking whether a field was removed
- confidence: sure

## Dotted keys in scalar maps have no schema leaf at their entry path
- where: packages/prefs-schema/src/holding.ts:108 (prefEntrySplit)
- scenario: A map of encoded boolean preferences has a key `en.US`. Schema lookup for `regions.en.US` splits it into key `en` and field `US`, which a boolean has no way to describe. The map's item should describe the entry at the whole key, so condition decoding and schema precedence can use the boolean leaf.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/judge.ts
- size: function
- cause: only maps with object or union items permit dotted keys
- confidence: sure

## Encoded auto values disappear from conditions on unset fields
- where: packages/prefs-schema/src/judge.ts:181 (shownValue)
- scenario: An encoded boolean declares default false and `auto: { on: true, value: true }`. Its encoding stores `'on'` and reads both `'on'` and true as on, with undefined reading as false. With no persisted value, `prefReader` returns true, while a condition evaluated by `prefJudge` sees false because its stored-form reader substitutes undefined before checking auto.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: encoding fallback bypasses auto resolution
- confidence: sure

## Files read

packages/prefs-schema/src/holding.ts
packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/judge.ts
packages/prefs-schema/src/label.ts
packages/prefs-schema/src/leafValue.ts
packages/prefs-schema/src/list.ts
packages/prefs-schema/src/map.ts
packages/prefs-schema/src/number.ts
packages/prefs-schema/src/object.ts
packages/prefs-schema/src/order.ts
packages/prefs-schema/src/params.ts
packages/prefs-schema/src/paths.ts

<!-- done: 6 findings, files read: 13 -->
