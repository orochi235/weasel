## Smooth path commands reflect controls from the wrong curve family
- where: packages/icons/src/markHull.ts:101 (pathPoints)
- scenario: A mark uses `M2 10 Q5 2 8 10 S12 10 16 10`. SVG starts the smooth cubic with its first control at (8,10), keeping that segment flat. The hull parser reflects the preceding quadratic control to (11,18), so the cut erases the subject below the visible mark. A smooth quadratic after a cubic has the same problem in reverse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one reflected control shared by cubic and quadratic commands
- confidence: sure

## A fallback cut keeps the mark's paint color in the luminance mask
- where: packages/icons/src/mark.ts:98 (outlineCut)
- scenario: A custom mark has a light secondary stroke, such as `<path transform="translate(1 1)" stroke="#fff" d="M2 10H18"/>`. The transform selects the fallback, which copies the white stroke into the cut. In the SVG renderer's luminance mask, white preserves the subject, so the clearance on both sides of that stroke disappears. HUD's destination-out rendering still erases there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback preserves paint that overrides the cut group's black paint
- confidence: sure

## Dropping a variant during its registration notice exposes an unknown variant with live tables
- where: packages/icons/src/variants.ts:71 (createVariants.load)
- scenario: A subscriber uses a variant's first arriving glyph to close a picker and drops the variant with `provideVariants({}, { replace: true })`. The nested replacement notice reports `unknown` while the glyphs and namespace claim still exist. A subscriber handling that notice cannot immediately register a different owner's table for the now-dropped namespace. The release becomes available only after the original add notice returns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: table registration notifies before its release is saved
- confidence: sure

## Simultaneously replacing base tables and dropping a variant can throw a namespace conflict
- where: packages/icons/src/react/IconRegistryProvider.tsx:37 (useOwnedRegistry)
- scenario: A provider switches icon packs. The old pack's loaded `extra` variant owns the `badges` namespace. One render removes `extra` from `variants` and supplies a new base table for `badges` from the new pack. The base-table effect runs before the variant effect drops `extra`, so `registry.add` throws even though the final prop set has only one owner for the namespace.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: base tables install before obsolete variant tables are released
- confidence: sure

## A pen lift without a following segment enlarges the mark cut
- where: packages/icons/src/markHull.ts:130 (pathPoints)
- scenario: A custom mark path ends with a pen lift, such as `M5 10H15 M2 2`. SVG draws just the horizontal stroke. The hull parser includes and inflates the trailing move, leaving a roughly triangular cut that erases part of the subject well above the mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move-only subpaths counted as ink
- confidence: sure

## Files read

packages/icons/src/icons.gen.ts
packages/icons/src/icons.table.ts
packages/icons/src/index.ts
packages/icons/src/mark.ts
packages/icons/src/markHull.ts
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

<!-- done: 5 findings, files read: 16 -->
