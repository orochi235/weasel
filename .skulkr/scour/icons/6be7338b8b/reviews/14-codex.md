## A nested scope switching to an empty table list keeps the parent registry
- where: packages/icons/src/react/IconRegistryProvider.tsx:40 (useOwnedRegistry)
- scenario: Mount a nested scope without props, then set its icons prop to a stable empty array to give it an empty registry. The update renders with held still undefined, then the effect updates the ref and calls add([]), which emits no notice. With no further updates the children keep seeing the parent's glyphs instead of using the empty registry.
- evidence: read
- severity: medium
- size: function
- cause: readiness depends on a registry notification for a no-op registration
- confidence: sure

## The provider retains its original icon tables after replacement
- where: packages/icons/src/react/IconRegistryProvider.tsx:22 (useOwnedRegistry)
- scenario: Mount with a dynamically assembled icon table, then replace it while keeping the provider mounted. The effect releases the original registration, but the permanent state object still holds seed.icons and seed.release, keeping the original table and registration closures reachable for the provider's lifetime.
- evidence: read
- severity: low
- size: function
- cause: the initial table seed stays in state after being consumed
- confidence: sure

## A registry retains removed glyphs through its cached entries
- where: packages/icons/src/registry.ts:72 (createIconRegistry)
- scenario: Read entries while a large variant is loaded, close the picker, and remove the variant. The registry releases the glyphs from its underlying store but retains the former entries and reflected stacks indefinitely if the rest of the app only calls get. Removing the variant should allow those glyphs to be collected once external references are gone.
- evidence: read
- severity: low
- size: function
- cause: the projected entries cache is invalidated only on a subsequent read
- confidence: sure

## The mark cut ignores valid SVG attribute spellings
- where: packages/icons/src/mark.ts:48 (markLayers)
- scenario: Register a custom solid dot mark with SVG body `<circle cx='10' cy='10' r='5' fill='currentColor' stroke='none'/>`. The mark renders, but its cut retains stroke='none', leaving the subject directly against the dot instead of clearing the promised band. The equivalent double-quoted SVG clears the band.
- evidence: read
- severity: low
- size: function
- cause: SVG attribute rewriting matches only one literal serialization
- confidence: sure

## Variant replacement exposes a partially applied loader set to subscribers
- where: packages/icons/src/variants.ts:34 (provide)
- scenario: With variant A loaded, replace the loader set with B. Releasing A's tables synchronously notifies subscribers while A is already unknown and B is still unknown. A subscriber asking to load B in response to A disappearing gets a resolved no-op, even though B is part of the same replacement.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: function
- cause: releasing tables publishes changes before applying the new loader set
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

<!-- done: 5 findings, files read: 15 -->
