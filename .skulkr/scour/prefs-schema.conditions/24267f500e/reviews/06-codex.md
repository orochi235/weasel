## An action leaf can declare neither a registered action nor a callback
- where: packages/prefs-schema/src/action.ts:24 (PrefAction)
- scenario: A form author writes a Reset button with `kind: 'action', name: 'Reset', description: '', default: undefined` and forgets to wire the callback. The declaration typechecks and cannot fire anything. The type should require at least one dispatch mechanism while retaining the stated precedence when both are present.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independently optional dispatch fields
- confidence: sure

## Builder return types can promise options that the call never supplied
- where: packages/prefs-schema/src/build.ts:55 (pref.number)
- scenario: A typed wrapper calls `pref.number<{ auto: { on: true } }>('Width', 10)` while omitting its optional options argument. The result type promises an auto configuration, while the runtime leaf has no `auto` field. The same mismatch applies to the other builders with optional generic options.
- evidence: read
- severity: low
- fix:
- size: design
- cause: optional argument supplies required result properties
- confidence: sure

## Builder options can introduce a clearable leaf whose return type says it is pinned
- where: packages/prefs-schema/src/build.ts:55 (pref.number)
- scenario: Pass `const options = { description: 'Line width', clearable: true } as const` to `pref.number('Width', 2, options)`. The generic options constraint accepts the extra key alongside the description, and the builder copies it. The leaf has `clearable: true` at runtime despite a return type that promises `clearable?: false`. The enum and ramp builders have the same mismatch.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reserved options remain assignable through generic inference
- confidence: sure

## An in-place condition edit leaves the group resolver returning its previous rewrite
- where: packages/prefs-schema/src/groupConditions.ts:67 (resolvedOf)
- scenario: Assemble a typed group with a leaf enabled by `{ from: 'group', path: 'on' }`, resolve it, then replace that leaf's `enableIf` with a test of `editable` before resolving the same schema again. The returned leaf still checks the original switch. These declarations and their condition fields are mutable in the input type.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/groups.ts, packages/prefs-schema/src/schema.ts
- size: design
- cause: identity cache over mutable schema input
- confidence: sure

## Section members with the same key silently share one value path
- where: packages/prefs-schema/src/helpers.ts:128 (prefSectionLeaves)
- scenario: Combine two independently authored property sections that each contain a `visible` leaf, one with an on default and one with an off default. Both declarations flatten to `visible` and can be drawn, but `prefLeafAt` and condition lookup can use only one definition and edits have only one address. The flattening walk should reject the duplicate so the caller can give the controls distinct addresses or explicitly alias a shared setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uniqueness checked at neither level of the section flattening walk
- confidence: sure

## Flattening values emits entries for leaves that cannot hold a value
- where: packages/prefs-schema/src/helpers.ts:316 (flattenPrefValues)
- scenario: A layout replaces a stored `view.grid` toggle with an alias at the same key and flattens an existing value tree that still has `view.grid: true`. Flattening emits the stale boolean under the alias path, even though the alias has no value path. An old value under a path reused for a label or action is likewise emitted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: leaf walk omits the value-bearing check
- confidence: sure

## Condition validation rejects a typed combinator with an explicit undefined optional field
- where: packages/prefs-schema/src/condition.ts:79 (formOf)
- scenario: A schema helper assembles `const condition: PrefCondition = { all: [{ from: 'group', path: 'on' }], any: undefined }`. The evaluator treats this as an `all`, and JSON drops the undefined property, but validation rejects the in-memory form because it counts two keys. The group resolver therefore leaves the group-relative test unresolved until the same schema goes through JSON.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: combinator classification counts undefined optional fields as present
- confidence: sure

## Validating reused condition parts can take exponential time
- where: packages/prefs-schema/src/condition.ts:103 (wellFormed)
- scenario: A schema generator wraps a reusable condition at each level as `{ any: [{ all: [testA, previous] }, { all: [testB, previous] }] }`, adding one level for each choice. The graph with 25 levels is small, but validation revisits the same successful subtree along every route and can stall schema resolution. The condition tests explicitly support sharing a child object.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cycle detection tracks only current ancestors and forgets validated parts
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

<!-- done: 8 findings, files read: 10 -->
