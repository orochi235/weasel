## Mark clearance ignores valid SVG attribute spellings
- where: packages/icons/src/mark.ts:49 (markLayers)
- scenario: Register a custom filled dot mark with a hand-authored SVG body using single-quoted `stroke='none'`, then place it over a subject edge. The cut still has no stroke, so the subject reaches the edge of the dot instead of clearing the documented band. The equivalent double-quoted SVG clears the band.
- evidence: read
- severity: medium
- size: function
- cause: literal attribute replacements depend on serialization
- confidence: sure

## Joining an explicit empty icon scope can leave children in the parent registry
- where: packages/icons/src/react/IconRegistryProvider.tsx:39 (useOwnedRegistry)
- scenario: Under a populated provider, mount an IconRegistryScope with no props, then give it a stable empty icon-table array to isolate its children. The render still sees an undefined held value and uses the parent registry. The effect assigns the empty array, but add([]) emits no notice, so without another render the children keep resolving parent glyphs.
- evidence: read
- severity: medium
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: readiness relies on a registry notice for a no-op add
- confidence: sure

## Empty tables can claim names that can never qualify an icon
- where: packages/icons/src/registry.ts:89 (add)
- scenario: Register an empty table for a custom pack with namespace `my pack`, for example while initializing its glyph list. Registration succeeds and owner('my pack') reports a claim. As soon as the pack adds its first glyph, registration rejects the same namespace. Namespace validity should be independent of whether the table has glyphs yet.
- evidence: read
- severity: low
- size: line
- cause: namespace syntax validated only inside the glyph loop
- confidence: sure

## Nested variant replacement can leave loaders from both replacements installed
- where: packages/icons/src/variants.ts:29 (provide)
- scenario: With a loaded `all` variant, replace the loaders with `{ compact }`. A registry subscriber reacts once to removal of the old glyphs by replacing the loaders with `{ full }`. The release notifies synchronously before the outer replacement has installed `compact`, so the nested replacement installs `full` and the outer call then installs `compact`. Both names end up idle even though neither replacement supplied both.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: function
- cause: replacement publishes table releases before updating all loader state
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
