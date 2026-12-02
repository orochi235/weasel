# icons — blind review findings

## `override` registers a ref `add` would refuse, so an unqualified override is listed but never resolves
- where: packages/icons/src/registry.ts:122 (createIconRegistry → override)
- scenario: a caller reads an override's ref from runtime data and casts it (`r.override('plus' as IconRef, g)`, or `'ui:pl us'`). `override` checks only the glyph, so it pushes under the raw key. `entries()` then lists an `IconEntry` whose `ref` is `'plus'`, which a picker shows and saves, and `toIconRef`/`toIconSpec` drop it on load. `get('ui:plus')` never sees it. `add` refuses exactly this case ("A ref a saved value cannot read back would be listed and picked, then lost on load"), so the registry decides ref validity two different ways. It should throw a `TypeError` the way `add` does when `toIconRef(ref) === undefined`.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: ref validation only on the table path
- confidence: sure

## A table with no icons claims a namespace that no ref can use, with no validation
- where: packages/icons/src/registry.ts:81 (createIconRegistry → add)
- scenario: `add({ namespace: 'a b', owner: '@x', icons: {} })` or `namespace: ''`. The ref check runs once per icon name, so with an empty `icons` the namespace is never checked. The table is accepted and `claims` records `'a b'`. `owner('a b')` reports `@x` for a namespace that can never hold a valid ref, and a later rival table with the same malformed namespace gets an `IconNamespaceClaimedError` instead of the `TypeError` it should get. The namespace should be checked on its own: non-empty, with no colon or whitespace.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: namespace validated only through its icons' refs
- confidence: sure

## Files read
packages/icons/src/icons.gen.ts
packages/icons/src/icons.table.ts
packages/icons/src/index.ts
packages/icons/src/mark.ts
packages/icons/src/names.ts
packages/icons/src/pbt.fixture.ts
packages/icons/src/react.ts
packages/icons/src/react/IconRegistryProvider.tsx
packages/icons/src/react/useIconGlyph.ts
packages/icons/src/react/useIconVariant.ts
packages/icons/src/registry.ts
packages/icons/src/shapes.ts
packages/icons/src/spec.ts
packages/icons/src/table.ts
packages/icons/src/variants.ts

<!-- done: 2 findings, files read: 15 -->
