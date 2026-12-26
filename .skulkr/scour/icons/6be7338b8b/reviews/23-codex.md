## A smooth path curve reflects a control point from the wrong curve family
- where: packages/icons/src/markHull.ts:100 (pathPoints)
- scenario: A custom mark has `M2 10Q4 2 8 10S12 10 16 10`. SVG starts the smooth cubic with its first control at (8,10). The cut instead starts with the reflected quadratic control at (12,18), erasing subject ink below the horizontal cubic. Switching from a cubic to a smooth quadratic has the same problem.
- evidence: read
- severity: low
- fix: packages/icons/src/markHull.ts
- size: function
- cause: shared reflection state for cubic and quadratic commands
- confidence: sure

## A pen-up move expands the knockout even when it draws nothing
- where: packages/icons/src/markHull.ts:130 (pathPoints)
- scenario: A custom mark uses `<path d="M4 10h8M18 18"/>`, as can happen when a path builder leaves a terminal move. SVG only inks the horizontal segment, but the cut takes the hull through (18,18), which removes unrelated subject ink.
- evidence: read
- severity: low
- fix: packages/icons/src/markHull.ts
- size: function
- cause: move endpoints included as ink
- confidence: sure

## An explicit stroke width defeats the clearance on the outline fallback
- where: packages/icons/src/mark.ts:94 (outlineCut)
- scenario: Use a transformed align glyph such as the left align glyph from packages/editing/icons/align.mjs as a mark. Its line sets stroke-width="1", so the cut draws that line at exactly the same width as the visible mark. A subject stroke crossing the line reaches the mark with zero clearance, even though the outline fallback is meant to clear a band around it.
- evidence: read
- severity: medium
- fix: packages/icons/src/mark.ts
- size: function
- cause: explicit width shadows the enlarged cut width
- confidence: sure

## The mark hull misses miter tips and extends past butt caps
- where: packages/icons/src/mark.ts:81 (hullCut)
- scenario: Use the core hollow triangle marker from packages/core/icons/marker.mjs as a mark. The triangle's mitered tip projects farther than half its stroke width, so inflating the centerline by a round pen puts the knockout boundary closer than the promised clearance. The same glyph's butt-capped stem is given extra clearance behind its flat end.
- evidence: read
- severity: low
- fix: packages/icons/src/markHull.ts
- size: design
- cause: round pen assumed for every cap and join
- confidence: sure

## A clipped mark cannot clear a band past its clip edge
- where: packages/icons/src/mark.ts:91 (outlineCut)
- scenario: Use a core nudge-anchor glyph from packages/core/icons/anchor.mjs as a mark. Its hatched block is clipped by a nested SVG viewport. A subject stroke just outside the block's edge survives right up to the hatch, because the outline cut keeps the same viewport and clips away the clearance beyond it.
- evidence: read
- severity: low
- fix: packages/icons/src/mark.ts
- size: design
- cause: growing the stroke before the original clip
- confidence: sure

## Dropping a variant during its registration notice leaves its tables live until the listener returns
- where: packages/icons/src/variants.ts:71 (createVariants.load)
- scenario: A registry subscriber sees a newly loaded glyph and calls provideVariants({}, { replace: true }), as in packages/icons/src/registry.test.ts. In that same callback, the variant now reports unknown, but get and owner still return its data. A subscriber that immediately registers an alternative table under that namespace gets IconNamespaceClaimedError. The old release handle is only available after the registration notice returns.
- evidence: read
- severity: medium
- fix: packages/icons/src/variants.ts
- size: function
- cause: publication before recording the registration release
- confidence: sure

## Replacing a variant with an eager table in one provider update can throw
- where: packages/icons/src/react/IconRegistryProvider.tsx:37 (useOwnedRegistry)
- scenario: Mount a provider whose lazy variant owns the app namespace. Once it has loaded, rerender with that variant removed and an eager table for app from a different owner. The icons effect registers the eager table before the variants effect drops the outgoing one, so the provider throws IconNamespaceClaimedError even though both prop sets are valid individually.
- evidence: read
- severity: medium
- fix: packages/icons/src/react/IconRegistryProvider.tsx
- size: function
- cause: eager additions precede outgoing variant releases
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

<!-- done: 7 findings, files read: 16 -->
