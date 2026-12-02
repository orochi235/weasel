# Findings: icons

## `entries()` reports an overridden icon's `owner` as the override's source, not the namespace owner
- where: packages/icons/src/registry.ts:121 (createIconRegistry → entries)
- scenario: a `ui` table owned by `@weasel-js/ui` registers `ui:markAdd`, then an app calls `registry.override(ref, glyph)`. `entries()` then gives `owner: 'override'` (or whatever `source` was passed) for that ref, while `registry.owner('ui')` still says `@weasel-js/ui`. An icon browser that groups or labels entries by `owner` files the overridden glyph under a publisher called "override". It should report the namespace's owner, since `overridden: true` already says an override is live. An override on a ref in a namespace no table claims has no owner to report at all.
- evidence: read (`owner: e.source!`; `override` pushes with `{ source, rank: OVERRIDE_RANK }`)
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: entry owner taken from the live registrant's source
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

<!-- done: 1 findings, files read: 15 -->
