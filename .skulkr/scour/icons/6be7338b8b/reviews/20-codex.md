## Smooth Béziers reflect a control point from the wrong curve family in mark cutouts
- where: packages/icons/src/markHull.ts:101 (pathPoints)
- scenario: A custom SVG mark with `M2 10 Q8 18 10 10 S16 10 18 10` renders the smooth cubic with its first control at (10,10), since the preceding segment is quadratic. The cut uses (12,2), erasing extra subject ink above the mark. A smooth quadratic after a cubic has the same cross-family error.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared reflection state for quadratic and cubic commands
- confidence: sure

## A move-only subpath enlarges a mark's knockout even though it draws no ink
- where: packages/icons/src/markHull.ts:129 (pathPoints)
- scenario: A custom SVG mark whose path is `M12 12h4 M2 2` only draws the horizontal stroke. The isolated move contributes (2,2) to the inflated hull, clearing subject strokes far from the visible mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move endpoints included in the ink point set
- confidence: sure

## Inline CSS transforms draw a mark in a different place from its cutout
- where: packages/icons/src/mark.ts:71 (hullCut)
- scenario: A custom mark drawn as `<path style="transform:translate(6px, 6px)" d="M2 2h4"/>` is translated by the SVG renderer. The hull is still computed at the original coordinates, so the subject is cut in the wrong place. A transform the hull cannot read should select the documented outline fallback, which retains the style.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: transform detection checks only presentation attributes
- confidence: sure

## An explicit stroke width defeats clearance in the outline fallback
- where: packages/icons/src/mark.ts:97 (outlineCut)
- scenario: A custom mark uses `<path transform="translate(1 1)" stroke-width="2" d="M4 10h12"/>`. The transform selects the outline fallback, which leaves the cut path at width 2, exactly the painted stroke's width. A subject line crossing the mark reaches its edge with no clearance. The cut needs the explicit stroke width plus the clearance on both sides.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-element stroke width overrides the widened cut group
- confidence: sure

## Explicit paint colors in fallback markup can make the SVG cutout reveal the subject
- where: packages/icons/src/mark.ts:95 (outlineCut)
- scenario: Use a transformed white silhouette such as `<circle transform="translate(1 1)" cx="10" cy="10" r="5" fill="#fff" stroke="none"/>` as an SVG mark. The fallback preserves the white fill. In the luminance mask used by Icon, the white interior reveals the subject and leaves only a ring of clearance. The fallback silhouette should erase the subject throughout its interior regardless of the mark's paint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: original paint leaks into the cut layer
- confidence: sure

## Swapping from variant tables to a new namespace owner can throw during a provider update
- where: packages/icons/src/react/IconRegistryProvider.tsx:37 (useOwnedRegistry)
- scenario: A provider has a loaded theme variant whose table claims a custom namespace for owner A. In one render the app removes that variant and supplies an inline table for the same namespace from owner B. The new props contain only owner B, but the icons effect calls add while A's old variant still owns the namespace. It throws before the later variants effect can drop A's tables.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incoming tables are installed before outgoing variants are released
- confidence: sure

## A reentrant variant removal announces a dropped variant while its tables still claim the namespace
- where: packages/icons/src/variants.ts:71 (createVariants.load)
- scenario: A registry subscriber drops an optional icon pack when its glyphs first appear. In the replacement notification a second subscriber sees the pack's state as unknown and installs a fallback table under that namespace. The old pack still owns the namespace during that notification, so the fallback registration throws. The release handle only becomes available after the add notification returns, so the release happens after observers have already seen the incomplete drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: add announces its tables before the variant records their release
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
