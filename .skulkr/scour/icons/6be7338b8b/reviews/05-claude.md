# Findings: icons

## `qualify` and `splitIconRef`/`toIconRef` disagree on what counts as qualified
- where: packages/icons/src/names.ts:11 (qualify)
- scenario: `scopedIcon('shape')` called from untyped code (JS, a cast, a name built at run time) with `'a b'` or `':x'`: `qualify` treats any name holding a colon as already qualified and qualifies one holding whitespace, returning `'shape:a b'` or `':x'` as an `IconRef`, which `QUALIFIED` rejects, so `toIconRef`/`toIconSpec` read the same string as no icon and `splitIconRef` returns `undefined`. Two answers to "is this a qualified ref" in one file; `qualify` should test with `QUALIFIED` (or the bare-name half of it). The type of `scopedIcon` keeps typed callers out, so only untyped input reaches it.
- evidence: read
- severity: low
- fix: packages/icons/src/names.ts
- size: line
- cause: two predicates for one decision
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

<!-- done: 1 findings, files read: 15 -->
