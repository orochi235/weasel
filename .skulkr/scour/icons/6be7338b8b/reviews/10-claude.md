# Findings: icons

## IconRegistryScope that becomes its own registry renders its children once from an empty registry
- where: packages/icons/src/react/IconRegistryProvider.tsx:56 (IconRegistryScope / useOwnedRegistry)
- scenario: `<WeaselProvider>` nested under another provider mounts with no `icons`/`iconVariants` (so `own` is false and it passes the parent's registry), then a later render passes `icons`. That render flips `own` to true and provides the owned registry, which holds nothing yet: `useOwnedRegistry` seeds tables only in its `useState` initializer (already run with `icons` undefined), and the new tables are added only in the effect. Every `useIconGlyph` below commits once with `undefined` (icons blank, and the parent's glyphs gone too) before the effect's `add` notifies and they re-render. Expected: switching to its own registry draws the given tables on the first render, as a first mount does.
- evidence: read
- severity: low
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: tables are registered only in the initializer or an effect
- confidence: likely

## `IconEntry.overridden` is true for an override with no table glyph under it
- where: packages/icons/src/registry.ts:121 (entries)
- scenario: `r.override('app:logo', glyph)` with no table in namespace `app`; `entries()` reports `overridden: true` because the live registrant has rank 1, though the field's doc says "Registered with `override`, over a table's glyph" and nothing is overridden. A picker or devtools view listing overridden icons shows it as replacing a shipped glyph. Expected: `overridden` true only when a rank-0 (table) registrant sits under the override, i.e. `e.shadowed.some(r => (r.rank ?? 0) < OVERRIDE_RANK)`.
- evidence: read
- severity: low
- size: line
- cause: tests the live rank, not that something is shadowed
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

<!-- done: 2 findings, files read: 15 -->
