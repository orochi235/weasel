## Smooth SVG curves reflect control points from the wrong curve family
- where: packages/icons/src/markHull.ts:101 (pathPoints), packages/icons/src/markHull.ts:110 (pathPoints)
- scenario: Use a custom mark with path M2 10Q4 2 10 10S16 10 18 10. SVG starts the S segment with its first control point at (10,10), but the cut hull reflects the Q control to (16,18), growing the cut into the space below a straight segment. A T after C or S has the same problem in the opposite direction.
- evidence: read
- severity: low
- size: function
- cause: shared smooth-curve control history
- confidence: sure

## A move-only subpath contributes phantom ink to the mark's cut
- where: packages/icons/src/markHull.ts:129 (pathPoints)
- scenario: Compose a mark whose path is `M4 10H10 M18 18`. The trailing move draws nothing in SVG, but its coordinates are added to the hull and inflated as if stroked. A subject stroke passing through that corner is erased far from the visible mark.
- evidence: read
- severity: low
- size: function
- cause: move coordinates emitted before a segment draws
- confidence: sure

## Fallback clearance shrinks when a mark uses a scale transform
- where: packages/icons/src/mark.ts:116 (markLayers)
- scenario: Compose a bookmark mark authored in a 40-unit coordinate system and fitted to its 20-unit frame with `<g transform="scale(.5)">…</g>`, as supported by the documented outline fallback. The transform also scales the cut's inherited stroke width, so the subject is cleared by only 0.75 units beyond the visible mark at the default slot, half the intended 1.5-unit clearance.
- evidence: read
- severity: low
- size: design
- cause: frame-space clearance applied in local coordinates
- confidence: sure

## The variant hook can retry a failed first load without remounting
- where: packages/icons/src/react/useIconVariant.ts:17 (useIconVariant)
- scenario: Mount the icon picker with an idle variant and a loader that rejects immediately, for example a dynamic import whose failure is already cached. If React observes idle on the mount and failed on the next commit, with no loading commit between, `idle` changes from true to false and the effect calls the failed loader again. The stated retry policy waits for a remount or a replacement loader.
- evidence: read
- severity: low
- size: function
- cause: retry-on-mount branch also runs on an idle dependency change
- confidence: likely

## A mitered mark's cut is computed from a round join
- where: packages/icons/src/mark.ts:80 (hullCut)
- scenario: Author a sharp chevron mark with `<path stroke-linejoin="miter" d="M5 13L10 5L15 13"/>`. The visible join projects further above the apex than half the stroke width. The hull grows the path by a round pen and never reads the join, so a subject stroke above the visible tip gets less clearance than a subject stroke beside an edge.
- evidence: read
- severity: low
- fix: packages/icons/src/markHull.ts
- size: design
- cause: all stroke envelopes modeled as round
- confidence: sure

## Registry subscribers see variant glyphs while the variant still reports loading
- where: packages/icons/src/variants.ts:71 (createVariants)
- scenario: Subscribe before calling `loadVariant('all')` for a table containing a new glyph. The listener sees that glyph and its namespace owner in the registration notification while `variantState('all')` is still `loading`. The registry waits until a later promise callback to report `loaded`. A picker that keeps its loading state until the variant is ready receives the new entries and the old status in the same snapshot.
- evidence: read
- severity: low
- size: function
- cause: table registration and successful settlement publish separately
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

<!-- done: 6 findings, files read: 16 -->
