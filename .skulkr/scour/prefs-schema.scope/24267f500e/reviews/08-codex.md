## Conditions decode fields of array-backed objects with the wrong siblings
- where: packages/prefs-schema/src/shown.ts:68 (siblingsOf)
- scenario: Declare an object with a documented `fromScalar` lift from an array into named fields, as exercised in object.test.ts. An encoded toggle in that object can read its stored field through the lift but receives the original array as siblings in a condition. An encoding that checks a named sibling then reports off even when the lifted sibling makes it on.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: accepts any object before applying the schema's object lift
- confidence: sure

## The open custom leaf type accepts malformed built-in leaves
- where: packages/prefs-schema/src/schema.ts:389 (PrefLeaf)
- scenario: A caller can declare a `PrefLeaf` with `kind: 'object'`, a name, a description and `default: {}`, omitting `children`. This typechecks through `PrefCustom`. Repairing its stored object enters the built-in object branch and passes missing children to `prefSectionLeaves`, which expects a members record.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: custom kind type includes all reserved built-in names
- confidence: sure

## Conditions skip encoding when a map field resolves through the fallback key
- where: packages/prefs-schema/src/shown.ts:55 (shownReaderOver)
- scenario: A map's object item declares an encoded boolean at both `enabled` and `details.enabled`. The map holds only key `card`. For `cards.card.details.enabled`, the schema lookup picks the longest possible key `card.details`, while the stored reader notices that key is absent and falls back to `card`, reading the string held at `details.enabled`. The shown reader tests existence against `card.details` and returns the string, so a condition comparing the toggle to true fails even when the encoding reads it as on.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts, packages/prefs-schema/src/judge.ts
- size: design
- cause: decoding and stored reads resolve map keys independently
- confidence: sure

## Weighted scope reads can exceed the engine's function argument limit
- where: packages/prefs-schema/src/scope.ts:167 (scaled)
- scenario: Give a numeric preference four admitted selectors, each with 32 choices, and blend all choices equally from its generated shared default. The weight walker emits 32^4 alternatives even though the default has only four scope nodes. Spreading those products into Math.max throws on engines with lower argument limits, so the read fails instead of returning the shared default.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spreading an unbounded alternatives array into Math.max
- confidence: sure

## Files read

packages/prefs-schema/src/presets.ts
packages/prefs-schema/src/repair.ts
packages/prefs-schema/src/schema.ts
packages/prefs-schema/src/schemaIcon.typetest.ts
packages/prefs-schema/src/scope.ts
packages/prefs-schema/src/scopeSpec.ts
packages/prefs-schema/src/shown.ts

<!-- done: 4 findings, files read: 7 -->
