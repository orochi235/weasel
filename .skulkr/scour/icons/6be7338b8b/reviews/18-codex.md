## A scope given an empty table array keeps using its parent registry
- where: packages/icons/src/react/IconRegistryProvider.tsx:44 (useOwnedRegistry)
- scenario: Mount a scope under a parent with glyphs, then pass `icons={[]}` when a filtered table list arrives empty. The scope should take ownership with an empty registry, but `add([])` emits no notice, so the held snapshot stays undefined and descendants keep reading the parent's glyphs.
- evidence: read
- severity: medium
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: readiness depends on a notice that empty registration skips
- confidence: sure

## A nested replacement can leave loaders from both replacement sets
- where: packages/icons/src/variants.ts:34 (provide)
- scenario: Load variant A, subscribe to registry changes, and replace A with B. When the listener sees A go away it replaces the loader set with C. Releasing A notifies while the outer replacement is still in progress, so the outer call then adds B and leaves both B and C registered. A complete replacement should expose a coherent loader set to the listener and let its subsequent replacement remove B.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: function
- cause: release publishes a partially applied replacement
- confidence: sure

## Removing a variant before its loader starts still invokes the loader
- where: packages/icons/src/variants.ts:59 (load)
- scenario: Call `loadVariant('all')` and synchronously remove it with `provideVariants({}, { replace: true })`. The dynamic import still runs in the next microtask even though the variant was removed before any loader work began. The stale-run check only prevents installing the resulting tables, so a discarded variant can still fetch and evaluate the full icon module.
- evidence: read
- severity: low
- fix: packages/icons/src/variants.ts
- size: function
- cause: the pending-run guard comes after loader invocation
- confidence: sure

## Invalid positive run counts select default coverage with a fresh seed
- where: packages/icons/src/pbt.fixture.ts:9 (runs)
- scenario: Set `WEASEL_PBT_RUNS=1.5` when invoking the icons property suite. The fixture correctly falls back to its normal count because the override is fractional, but `scripts/vitest-pbt-seed.setup.ts` treats the same value as a deep run and skips the normal fixed seed. An invalid deep-run setting should preserve both default run count and default reproducibility.
- evidence: read
- severity: low
- fix: scripts/vitest-pbt-seed.setup.ts
- size: line
- cause: unequal validity checks for the same environment setting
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
