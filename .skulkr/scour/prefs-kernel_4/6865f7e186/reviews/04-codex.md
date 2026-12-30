## PrefLeaf accepts incomplete built-in declarations and narrows them as complete
- where: packages/prefs-kernel/src/schema.ts:353 (isPrefCoreLeaf)
- scenario: Declare a `PrefLeaf` with `kind: 'enum'`, a name, a description and a default, while forgetting its options. The broad `PrefCustom` arm accepts it. After `isPrefCoreLeaf(leaf) && leaf.kind === 'enum'`, TypeScript permits `leaf.options.map(...)`, which throws because the guard checks only the kind. Built-in enum declarations should require options before callers can rely on that narrowing.
- evidence: read
- severity: medium
- size: design
- cause: custom leaf kind overlaps all built-in discriminants
- confidence: sure

## Creating an inner shared scope activates proposals for untouched selections
- where: packages/prefs-kernel/src/scope.ts:231 (writeDeclared)
- scenario: Declare an outer selector with no shared member in `defaultScope`, followed by an inner selector with an override proposal `compact: 20`. Use a numeric default of 10. With the outer selector unnamed, both inner choices read 10. Write 30 for inner `roomy` while the outer selector is still unnamed. The new inner scope gives `roomy` its own value and also exposes the `compact` proposal, so `compact` now reads 20. Creating the inner scope should preserve the 10 read by selections outside the edit.
- evidence: read
- severity: medium
- size: function
- cause: the missing-member branch creates a scope without preserving what untouched proposed options previously read
- confidence: sure

## A dotted map path can decode the value with another entry's union variant
- where: packages/prefs-kernel/src/shown.ts:67 (shownReaderOver)
- scenario: A map has union items. Variant A declares an encoded boolean field `flag` and variant B does not. Store variant B under map key `office.east` and variant A under `office`, with an encoded field declared at `east.flag`. A condition reads `presets.office.east.flag`. The value reader commits to the existing longest key `office.east` and returns its missing field. The shown reader rejects that entry's variant and tries the shorter `office` key, then decodes the missing value with the encoding and siblings of the shorter entry. An encoding that maps missing to true can make the condition hold for the absent field.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/holding.ts, packages/prefs-kernel/src/judge.ts
- size: design
- cause: variant matching can backtrack across map entry keys after the value reader has chosen its entry
- confidence: sure

## A proposed option can send form reads into an infinite scope loop
- where: packages/prefs-kernel/src/scopeSpec.ts:40 (prefOverridesLookup)
- scenario: Declare a scope by `mode` with a proposal for `dark` of `{ $by: 'mode', $in: {} }`. This is an ordinary acyclic object and typechecks as a proposed value. With `mode` set to `dark`, `prefReader` follows the proposal, then the inner scope asks for the same proposal again forever. The store already treats a proposal split by its own selector as the leaf default. The form should terminate and agree with the store.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/judge.ts, packages/prefs/src/repairedOverrides.ts
- size: function
- cause: the form's override lookup returns proposals without the store's inward-split validation
- confidence: sure

## Files read

packages/prefs-kernel/src/schema.ts
packages/prefs-kernel/src/scope.ts
packages/prefs-kernel/src/scopeSpec.ts
packages/prefs-kernel/src/shown.ts

<!-- done: 4 findings, files read: 4 -->
