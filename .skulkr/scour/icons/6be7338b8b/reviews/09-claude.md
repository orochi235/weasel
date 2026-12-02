# Findings: icons

## A failed variant load retries itself whenever the provider re-rendered during the load, which inline `variants` objects make routine
- where: packages/icons/src/variants.ts:73 (createVariants → load), with packages/icons/src/react/useIconVariant.ts:18–22
- scenario: `<IconRegistryProvider variants={{ all: () => import('virtual:weasel-icons/all') }}>` written inline, as the prop's own doc shows, under a parent that re-renders while the import is in flight (any state change above it). Each render's effect calls `provideVariants(..., { replace: true })` with a fresh loader, so `loaders.get(name) !== loader` when the run settles. A failed import (offline, 404 chunk) is then set to `'idle'` instead of `'failed'`. `useIconVariant`'s effect depends on `idle`, sees it go false → true, and calls `loadVariant` again at once. If the parent keeps re-rendering during each attempt, the failing import is retried with no limit and the state goes loading → idle → loading and never reaches `failed`. The hook's comment says a failure is retried by the next mount, not by a render loop. Expected: a loader that only changed identity, not what it loads, should not count as "a new loader to try". Settle on `'failed'` unless the replacement was provided after the failure, or have the provider compare the variant names and not the function identities.
- evidence: read
- severity: low
- fix: packages/icons/src/variants.ts, packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: loader identity treated as a new loader
- confidence: likely

## `add` accepts a table whose namespace or icon names hold a colon, whitespace or nothing, and registers glyphs no ref can reach
- where: packages/icons/src/registry.ts:77–84 (createIconRegistry → add)
- scenario: a hand-written table `{ namespace: 'my app', owner: 'x', icons: { 'a b': … } }`, or `namespace: ''`, or a name like `'a:b'`. Validation only checks that these are strings, so `add` succeeds and pushes keys `my app:a b`, `:a`, `ns:a:b`. `toIconRef`, `splitIconRef` and `toIconSpec` all reject those keys (`QUALIFIED` is `^([^:\s]+):([^:\s]+)$`), so a schema loaded as JSON can never name these glyphs. `qualify` also treats `'a:b'` as already qualified. The glyphs still show up in `entries()` and the gallery, but nothing can draw them, and nothing reports why. Expected: `add` should throw its TypeError on a namespace or icon name that `QUALIFIED` would not accept, the same way it already throws on a bad glyph.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts, packages/icons/src/names.ts
- size: line
- cause: name shape not validated at registration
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
