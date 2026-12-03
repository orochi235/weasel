# Findings: icons

## An overridden icon's `IconEntry.owner` names the override source, not the namespace's owner
- where: packages/icons/src/registry.ts:122 (createIconRegistry → entries)
- scenario: `add({ namespace: 'ui', owner: '@weasel-js/ui', icons: { x } })`, then `override('ui:x' as IconRef, g)` → `entries()` reports `ui:x` with `owner: 'override'` while `registry.owner('ui')` answers `'@weasel-js/ui'`. The same question, who owns this icon, gets two answers, and the entry already carries `overridden: true` for the override fact. An override passed `source: 'my-app'` makes `owner` read `'my-app'`, a package that holds no claim on `ui`. Expected: `owner` is the table owner (the namespace's claim holder), with the override shown by `overridden`, or the field is documented as "the live registrant's source".
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: owner read from the live registrant's source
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
