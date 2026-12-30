## Clearing an edited member of a nested proposal loses its proposed value
- where: packages/prefs-kernel/src/scope.ts:237 (writeDeclared)
- scenario: Use the nested proposal from packages/prefs/src/store.scopeSpec.test.ts: dark proposes density values compact = 2 and roomy = 8, and the leaf defaults to 1. Write 3 for dark/compact, then clear dark/compact with store.set('size', undefined). The first write copies the proposal into the stored dark member. Clearing drops compact from that copy, and subsequent reads see the stored dark member before the proposal, returning 1 for compact. Clearing should restore its proposed 2 while preserving the roomy value.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: design
- cause: copying the nested proposal shadows it after an individual member is cleared
- confidence: sure

## Built-in schema constraints can be bypassed through PrefLeaf
- where: packages/prefs-kernel/src/schema.ts:358 (PrefLeaf)
- scenario: Declare a PrefGroup containing an inline enum leaf with clearable: true, default: 'left', and left/right options. The group type accepts it through PrefCustom even though PrefEnum explicitly requires default: undefined for this case. With no value held, prefValueOrDefault in leafValue.ts returns undefined for this leaf while the prefs store initializes it from 'left' in snapshot.ts. The declaration should be rejected so both paths can honor the same clearable contract.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the open custom kind overlaps every built-in kind
- confidence: likely

## Weighted reads discard an outer option that reads the default through an unnamed inner selector
- where: packages/prefs-kernel/src/scope.ts:149 (weighScope)
- scenario: A number pref defaults to 4, with mode and an admitted document selector. Its dark member is split by document with one document-specific value and no shared member. Its light member is 8. With no document selected, separate dark and light reads return 4 and 8. A mode transition at equal weights should read 6, but the dark walk terminates without emitting its fallback, so the blend returns 8 for any positive light weight.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an unnamed selector without a shared member drops the incoming weight
- confidence: sure

## A condition can decode a dotted map path using a different entry from the one read
- where: packages/prefs-kernel/src/shown.ts:67 (shownReaderOver)
- scenario: Give a map of union items a variant p with an encoded boolean at enabled and another at details.enabled. Store both card.details with variant q and card with variant p, where q does not declare enabled but retains a raw enabled field containing 'on'. For cards.card.details.enabled, prefReader picks the existing longest key card.details and returns its raw 'on'. The shown reader discards the longest candidate because q has no matching field and then applies the shorter card entry's p encoding to that same raw value. A condition comparing with true can therefore hold even though the selected entry has no boolean encoding for that field.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/holding.ts, packages/prefs-kernel/src/judge.ts
- size: design
- cause: decoding resolves variants and alternative map keys independently of the stored-value read
- confidence: sure

## Files read

packages/prefs-kernel/src/schema.ts
packages/prefs-kernel/src/scope.ts
packages/prefs-kernel/src/scopeSpec.ts
packages/prefs-kernel/src/shown.ts

<!-- done: 4 findings, files read: 4 -->
