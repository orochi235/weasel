# icons — blind review findings

## A variant whose loader is swapped while it is loading or after it loaded keeps the old loader's tables; the new loader never runs
- where: packages/icons/src/variants.ts:44 (provide), packages/icons/src/variants.ts:56 (load)
- scenario: `<IconRegistryProvider variants={{ all: locale === 'a' ? loadA : loadB }}>`. `all` loads with `loadA` (state `loaded`), then the prop switches to `loadB`. `provide` replaces the loader but only resets a `failed` state to `idle`, so the state stays `loaded`, `load` returns at once, and `loadA`'s tables stay registered forever. The same happens if `loadA` is still in flight when `loadB` arrives and then succeeds: `current()` is still true, so `loadA`'s tables go in and the state becomes `loaded`. The provider's prop doc says "A new value replaces the last"; only a variant the new value drops is released, a variant whose loader changed is not reloaded.
- evidence: read
- severity: low
- fix: packages/icons/src/variants.ts, packages/icons/src/react/IconRegistryProvider.tsx (doc, or a loader-identity rule that tolerates inline literals)
- size: function
- cause: loader replacement only consulted in the `failed` state
- confidence: likely

## `add` accepts table glyph names and namespaces that no qualified ref can name
- where: packages/icons/src/registry.ts:79 (add)
- scenario: a hand-written table `{ namespace: 'my app', owner: 'x', icons: { 'a:b': g, '': g } }` validates and registers keys `my app:a:b` and `my app:`. `toIconRef`, `splitIconRef` and `toIconSpec` (names.ts `QUALIFIED`, no colon or whitespace in either half, neither empty) refuse every such ref, so a schema loaded as JSON can never name these glyphs, while `get('my app:a:b')` from a string does find one: two answers to "is this a valid icon name". Validation should refuse a namespace or name containing `:` or whitespace, or empty, as it already refuses a malformed glyph.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts, packages/icons/src/names.ts (export the part check)
- size: line
- cause: table keys not validated against the ref grammar
- confidence: sure

## `isGlyph` accepts a glyph whose tags are not strings
- where: packages/icons/src/registry.ts:53 (isGlyph)
- scenario: a JSON table with `"tags": [1, null]` passes `assertGlyph` (only `Array.isArray(g.tags)` is checked) though `IconGlyph.tags` is `readonly string[]`; a catalog search calling `tag.toLowerCase()` then throws on that entry. The check names "an array of tags" as the contract but does not hold its element type.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: element type of `tags` unchecked
- confidence: sure

## `IconRegistryScope` switching from joining a parent to owning a registry renders one pass with an empty registry
- where: packages/icons/src/react/IconRegistryProvider.tsx:56 (IconRegistryScope / useOwnedRegistry)
- scenario: a `WeaselProvider` inside another provider first renders with `icons={undefined}` (joins the parent), then gets `icons={tables}`. `own` turns true and the context switches to the owned registry at once, but that registry was seeded empty at mount and its tables arrive only in the effect, so every `useIconGlyph` below reads `undefined` for one committed render: glyphs that were drawn from the parent blank out, then reappear. The seed-in-render path that avoids this on first mount is not taken on the switch.
- evidence: read
- severity: low
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: tables registered only in an effect after the context switch
- confidence: likely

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

<!-- done: 4 findings, files read: 15 -->
