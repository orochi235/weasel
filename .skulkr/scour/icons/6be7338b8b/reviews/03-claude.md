## `IconEntry.owner` reports an override's source, not the namespace's owner, so `entries()` and `owner()` disagree
- where: packages/icons/src/registry.ts:121 (createIconRegistry → entries)
- scenario: register the `shape` table (owner `@weasel-js/icons`), then `registry.override(icon('triangle'), glyph)`. `registry.owner('shape')` answers `@weasel-js/icons`, but the `shape:triangle` entry from `entries()` has `owner: 'override'` (or whatever `source` the override passed). The entry already carries `overridden: true` to flag the override, so `owner` reading as the override's source answers "who owns this icon" a second, different way; a gallery grouping entries by owner files every overridden glyph under a fake owner `override`. An override-only ref (no table) also reports `overridden: true` though the field's doc says "over a table's glyph".
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: owner taken from the live registrant's source
- confidence: likely

## `add` accepts namespaces and icon names that no ref can reach
- where: packages/icons/src/registry.ts:82 (createIconRegistry → add)
- scenario: a hand-built table with `namespace: 'my ui'`, `namespace: ''`, `namespace: 'a:b'`, or an icon key containing `:` or whitespace is accepted; its glyphs register under keys like `my ui:plus` or `a:b:c`. `toIconRef`/`toIconSpec`/`splitIconRef` reject every such string (`/^([^:\s]+):([^:\s]+)$/`), so a schema naming the icon reads as none, and `owner()`/claims track a namespace no ref resolves into. Expected: the table is refused with the same `TypeError` as other malformed tables.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts, packages/icons/src/names.ts
- size: line
- cause: validation checks types, not the qualified-name grammar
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
