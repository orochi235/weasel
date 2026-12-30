## Conditions can decode a dotted map path against the wrong entry
- where: packages/prefs-kernel/src/shown.ts:67 (shownReaderOver)
- scenario: A map of unions has entries named `office.east` and `office`. One variant declares an encoded boolean at `enabled` and another declares an encoded boolean at `east.enabled`. The longer entry holds a third variant with neither field, and the shorter entry holds the variant with `east.enabled`. For `presets.office.east.enabled`, `prefReader` picks the longer existing key and reads an absent field. The shown reader skips that key because its variant does not match, then runs the shorter entry's encoding on the absent value. An encoding such as `stored === 'on'` turns it into false, so a condition testing for absence fails. The schema and encoding should come from the same entry as the value.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/holding.ts, packages/prefs-kernel/src/judge.ts
- size: function
- cause: map entry chosen after variant filtering
- confidence: sure

## Clearing an edited option inside a nested proposal loses its proposed value
- where: packages/prefs-kernel/src/scope.ts:237 (writeDeclared)
- scenario: Use the numbered `size` example in `packages/prefs/src/store.scopeSpec.test.ts`. Dark mode proposes compact 2 and roomy 8, and the leaf's default is 1. Set compact to 3, then set compact to undefined. The nested write clears the compact entry and leaves the outer dark entry pinned with roomy 8. Reads therefore bypass the outer proposal and compact reads 1, even though the store's `dropCleared` contract says it should read as never written, which was 2. Roomy should still read 8.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: design
- cause: pinning a nested proposal replaces its fallback
- confidence: sure

## Repeated enum option values skew weighted preference reads
- where: packages/prefs-kernel/src/scope.ts:185 (inOrder)
- scenario: Compose an enum's options from two lists that both include dark, with light appearing once. With a scoped numeric preference holding dark 10 and light 40, read using equal weights for dark and light. The weights name each option once, but the declared order emits dark twice and the store blends to 20 instead of 25. Each option should contribute its requested weight once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordering duplicates weighted keys
- confidence: sure

## An unnamed inner selector can remove an entire branch from a transition
- where: packages/prefs-kernel/src/scope.ts:149 (weighScope)
- scenario: Use the unset `ratio` preference in `packages/prefs/src/store.scopeSpec.test.ts`. Types mode reads 2. Dark mode with no layout named reads the default 1.1. Blend the modes equally without naming a layout. The dark branch reaches the empty layout scope and emits no member, so the intermediate read returns 2 instead of 1.55. The transition should include the dark branch's fallback with the weight it inherited from the mode selector.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: an omitted selector drops inherited weight when it has no shared member
- confidence: sure

## A group can accept a clearable enum with a default
- where: packages/prefs-kernel/src/schema.ts:358 (PrefLeaf)
- scenario: Declare a group child with `kind: 'enum'`, `options: [{ value: 'a', label: 'A' }]`, `clearable: true` and `default: 'a'`, and use `satisfies PrefGroup`. The child passes through the open `PrefCustom` arm despite the clearable enum rule. With no record the store returns 'a', while the form's preference reader treats the same field as clear. The schema type should reject the contradictory declaration at the group boundary.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/groups.ts
- size: design
- cause: open custom kind overlaps built-in kinds
- confidence: sure

## Files read

packages/prefs-kernel/src/schema.ts
packages/prefs-kernel/src/scope.ts
packages/prefs-kernel/src/scopeSpec.ts
packages/prefs-kernel/src/shown.ts

<!-- done: 5 findings, files read: 4 -->
