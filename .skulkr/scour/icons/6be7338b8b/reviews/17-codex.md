## A nested scope can stay on the parent's registry after receiving an empty table list
- where: packages/icons/src/react/IconRegistryProvider.tsx:69 (IconRegistryScope)
- scenario: A mounted scope inherits its parent's registry, then receives `icons={[]}` to take ownership with no initial glyphs. Its render still sees the old undefined held snapshot. The effect updates the ref, but adding an empty list publishes no notice, so the children can stay on the parent's registry until an unrelated render.
- evidence: read
- severity: medium
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: snapshot update depends on registration notifications
- confidence: sure

## The provider retains its first tables after replacing them
- where: packages/icons/src/react/IconRegistryProvider.tsx:22 (useOwnedRegistry)
- scenario: A long-lived provider starts with a project-specific table and switches to another project's tables. Cleanup unregisters the original glyphs, but React state still retains the original table and its release closure until unmount. The original project's glyph data stays in memory even after the caller discards the table.
- evidence: read
- severity: low
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: one-time seed retained in permanent state
- confidence: sure

## Replacing variants publishes a partly applied loader set
- where: packages/icons/src/variants.ts:34 (createVariants.provide)
- scenario: Loaded variants A and B are replaced in one call by C. The notification from releasing A runs subscribers while B is still loaded and C is still unknown. A subscriber that asks for C in response to A disappearing receives a resolved promise without starting C's loader.
- evidence: read
- severity: medium
- fix: packages/icons/src/variants.ts, packages/icons/src/registry.ts
- size: function
- cause: table releases notify before replacement finishes
- confidence: sure

## Equivalent SVG attribute syntax changes the clearance around a mark
- where: packages/icons/src/mark.ts:49 (markLayers)
- scenario: A custom filled dot mark uses the valid SVG attribute `stroke='none'`, as an SVG author can supply through `IconGlyph.body`. The mark renders normally, but its cut also keeps the stroke disabled, so the subject is erased only under the dot and the intended clearance is missing. The same SVG with double quotes produces the clearance.
- evidence: read
- severity: low
- fix: packages/icons/src/mark.ts
- size: function
- cause: literal matching of SVG attributes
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
<!-- done: 4 findings, files read: 15 -->
