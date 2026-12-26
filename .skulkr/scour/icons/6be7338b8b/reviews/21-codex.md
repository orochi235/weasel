## Smooth SVG curves reflect the control point of the wrong curve family
- where: packages/icons/src/markHull.ts:101 (pathPoints)
- scenario: Register a mark with `M2 10 Q6 2 10 10 S14 10 18 10` → SVG starts the cubic with its first control at (10,10), but the cut hull uses (14,18), carving into the subject below the actual mark and its intended gap. A cubic followed by T has the same problem in reverse.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one previous control point shared by cubic and quadratic curves
- confidence: sure

## A variant removed during its load notice is still visible during the removal notice
- where: packages/icons/src/variants.ts:71 (load)
- scenario: A registry subscriber removes `all` with `provideVariants({}, { replace: true })` when its newly loaded glyph appears, as in the existing drop-during-add test. Immediately after replacement returns, the same subscriber can read `variantState('all') === 'unknown'` while `get` still returns the removed glyph and `owner` still reports its table. The removal notification also precedes cleanup. Replacing the table synchronously with one from a new owner at that point throws a namespace collision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: publishing tables before attaching their release to the variant
- confidence: sure

## Invisible SVG geometry enlarges the mark's cut
- where: packages/icons/src/mark.ts:79 (hullCut)
- scenario: Register an exported SVG mark with a 20×20 background rectangle carrying `fill="none" stroke="none"` ahead of a small visible path. The invisible rectangle goes into the hull and the cut erases the subject across the whole slot, when clearance should follow the visible mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: adding outline points without checking whether either paint draws ink
- confidence: sure

## Marks on the outline fallback can leave subject strokes visible through the clearance band
- where: packages/icons/src/mark.ts:98 (outlineCut)
- scenario: Use a transformed line with an explicit `stroke-width="3"` as a custom mark. The transform selects the documented outline fallback. It preserves width 3 on the cut line as well as the rendered mark, so no clearance is created along either side. With the default slot, the cut stroke should be 9 units on the mark frame to leave 1.5 units on each side on the subject.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit stroke width overrides the widened cut group
- confidence: sure

## Fallback cut paint can erase in HUD and preserve the same pixels in SVG
- where: packages/icons/src/mark.ts:98 (outlineCut)
- scenario: Use a custom transformed line mark with `stroke="#fff"` over a subject stroke. The outline fallback widens the line but leaves its white stroke intact. HUD's destination-out clears the widened band by opacity, while the white band in the SVG luminance mask preserves the subject.
- evidence: read
- severity: low
- fix:
- size: function
- cause: carrying the visible mark's fill color into the erase layer
- confidence: sure

## A move-only SVG subpath can cut the subject far from the mark
- where: packages/icons/src/markHull.ts:130 (pathPoints)
- scenario: Use a custom mark path with `d="M0 0 M7 10H13"`. The first move draws nothing in SVG. The sampler adds that point and the cut extends diagonally from the visible horizontal stroke toward (0,0), erasing unrelated subject ink.
- evidence: read
- severity: low
- fix:
- size: function
- cause: treating each move as a painted point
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
