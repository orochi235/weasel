## Removing clickability can leave a focused tile's trace held
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:66 (IsoTile)
- scenario: A user tabs to a pickable tile, then the caller removes its onClick while keeping the tile mounted. React removes the blur handler alongside the button props, so a subsequent move of focus cannot clear the held focus or notify the chart until the tile unmounts.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: focus cleanup tied to unmount while blur handler is conditional
- confidence: sure

## A tile activates on keystrokes from its interactive descendants
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:61 (IsoTile)
- scenario: A caller supplies a focusable SVG link as a tile marker through children. Enter on the link bubbles to the tile, which prevents the link's default navigation and runs the tile callback. The focused link should activate itself.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: keyboard activation accepts descendant events
- confidence: sure

## Trace callbacks fire when the effective key stays the same
- where: packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)
- scenario: Hover a tile, tab to that same tile, then move the pointer away. onTrace gets the same key three times even though the traced key only changes once. The same thing happens when moving focus behind a different hovered tile.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: notification follows input events instead of changes to the resolved key
- confidence: sure

## Shelf layout changes remount tiles and discard keyboard focus
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:61 (TileShelf)
- scenario: Focus a tile in the second group of a pickable shelf, then append an item to the first group. The focused tile's item and group are unchanged, but its x changes, so React replaces the element and the user loses focus and the focus trace.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: render coordinates in the React key
- confidence: sure

## Shelf labels can overlap despite the space reserved for them
- where: packages/ui/src/components/IsoTile/tileShelfLayout.ts:32 (shelfLayoutFor)
- scenario: Put two adjacent groups with one tile each under long uppercase labels containing mostly wide letters such as W and M. At the default 10px font size, the labels can exceed the 6 units per character plus the 14-unit gap, so their centered text overlaps even though the layout promises space for the full labels.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx
- size: design
- cause: fixed character advance used as a width bound
- confidence: likely

## The trailing stack label starts inside an extended axis
- where: packages/ui/src/components/IsoTile/tileStacksLayout.ts:28 (stacksLayoutFor)
- scenario: The Passes story supplies seven columns and span 10. Its trailing label begins at x=272, within the axis that runs to x=380, although the trailing prop places it after the last column. The reserved label width also starts there, leaving little space after the axis itself.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: trailer position uses the supplied data length instead of the axis span
- confidence: sure

## Explicit ticks can render outside the chart's span and width
- where: packages/ui/src/components/IsoTile/TileStacks.tsx:63 (TileStacks)
- scenario: An application keeps fixed ticks [1, 5, 10] while filtering its columns down to five with no explicit span. The axis stops after column five but tick 10 is still drawn far beyond the SVG width and can overlap adjacent content because overflow is visible. Default ticks already respect the axis span.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: explicit ticks bypass the axis bounds
- confidence: sure

## Leaving a shared chart can erase a trace whose tile still has focus
- where: packages/ui/src/components/IsoTile/TileStacks.stories.tsx:42 (Shared)
- scenario: Supply onPick to the SharedTrace story so its stacks are keyboard-pickable. Focus a stack tile, hover a different item on the shelf, and move the pointer off the shelf. The shelf sends null to the shared setter and the still-focused stack no longer traces its key. The example's shared state needs to restore the focused tile once hover ends.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/useTrace.ts, packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx
- size: design
- cause: shared state receives resolved keys with no hover or focus ownership
- confidence: sure

## Files read

packages/ui/src/components/IsoTile/IsoTile.module.css
packages/ui/src/components/IsoTile/IsoTile.stories.module.css
packages/ui/src/components/IsoTile/IsoTile.stories.tsx
packages/ui/src/components/IsoTile/IsoTile.tsx
packages/ui/src/components/IsoTile/TileOutlines.tsx
packages/ui/src/components/IsoTile/TileShelf.module.css
packages/ui/src/components/IsoTile/TileShelf.stories.tsx
packages/ui/src/components/IsoTile/TileShelf.tsx
packages/ui/src/components/IsoTile/TileStacks.module.css
packages/ui/src/components/IsoTile/TileStacks.stories.tsx
packages/ui/src/components/IsoTile/TileStacks.tsx
packages/ui/src/components/IsoTile/index.ts
packages/ui/src/components/IsoTile/isoGeometry.ts
packages/ui/src/components/IsoTile/tileShelfLayout.ts
packages/ui/src/components/IsoTile/tileStacksLayout.ts
packages/ui/src/components/IsoTile/useTrace.ts
<!-- done: 8 findings, files read: 16 -->
