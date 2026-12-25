## A scope that takes over with an empty table list stays on its parent
- where: packages/icons/src/react/IconRegistryProvider.tsx:40 (useOwnedRegistry)
- scenario: Rerender a nested scope from omitted icons to an explicit empty array → the effect writes the array to holding.current, but add([]) sends no notice, so the scope keeps serving its parent's glyphs until another render or registry event. The explicit list is supposed to give the scope its own registry.
- evidence: read
- severity: medium
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: readiness depends on a notice that empty adds skip
- confidence: sure

## Empty tables can claim namespaces that cannot name any icon
- where: packages/icons/src/registry.ts:86 (createIconRegistry)
- scenario: Register an empty table while a publisher's namespace field is still blank, or contains a colon → add accepts it and owner reports a claim for that namespace. Adding the first otherwise valid glyph to the same table makes add reject it. Namespace validation should give the same answer before and after adding glyphs.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: namespace syntax checked only while iterating glyphs
- confidence: sure

## Variant replacement exposes a partial update that can erase a subscriber's registration
- where: packages/icons/src/variants.ts:33 (createVariants.provide)
- scenario: Replace two loaded variants with an empty loader map. A registry subscriber sees the first variant disappear and synchronously provides a loader for the second variant. The outer replacement resumes its deletion loop and drops the second name, including the loader just provided. Subscribers should see the completed replacement and be able to register from that state.
- evidence: read
- severity: low
- fix: packages/icons/src/registry.ts
- size: line
- cause: table releases notify before the replacement finishes
- confidence: sure

## A provider's variant load can register glyphs after unmount
- where: packages/icons/src/react/IconRegistryProvider.tsx:47 (useOwnedRegistry)
- scenario: A child uses useIconRegistry to hand the registry to an external inspector and starts a lazy variant load. Unmount the provider while the import is pending. Its base tables are released, but the import still installs variant tables in the retained registry. Already loaded variant tables likewise survive the provider's teardown.
- evidence: read
- severity: low
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: variant effect has no teardown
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
