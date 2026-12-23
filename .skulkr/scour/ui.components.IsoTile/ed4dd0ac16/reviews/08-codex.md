## Removing the pick handler can strand the focused trace
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:64 (IsoTile)
- scenario: Tab to a shelf tile and rerender the shelf without onPick while keeping its items. The same SVG group loses its onBlur handler, so moving focus away leaves the shelf tracing that tile. The trace should clear when the tile stops participating in keyboard focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus cleanup tied only to element unmount
- confidence: sure

## A removed tile can clear focus acquired by its replacement
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:85 (useHeldUntilUnmount)
- scenario: Replace a focused tile and have the parent restore keyboard focus to its successor in a layout effect. The successor reports focus before the removed tile's passive cleanup runs. The removed tile's onBlur sets the chart's focus slot to null, removing the successor's trace even though it has focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/useTrace.ts, packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx
- size: design
- cause: deferred cleanup clears focus without checking ownership
- confidence: sure

## Focus changes under a hover emit a duplicate trace notification
- where: packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)
- scenario: Hover tile A and use Tab to move focus to tile B. The effective trace stays A, but the focus handler emits onTrace('A') again. The documented change callback should fire when the effective key changes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional notification
- confidence: sure

## A shared hover erases the trace of a tile still focused in another chart
- where: packages/ui/src/components/IsoTile/useTrace.ts:18 (useTrace)
- scenario: Share traced and onTrace as in SharedTrace and supply onPick to both charts. Focus a stack tile, hover a shelf tile, then move the pointer out of the shelf while leaving keyboard focus in the stack. The shelf emits null and both charts clear their trace. The stack's focused key should resume tracing once the hover ends.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx, packages/ui/src/components/IsoTile/TileStacks.stories.tsx
- size: design
- cause: shared callback receives only each chart's local winner
- confidence: sure

## Standalone pickable tiles can render an unnamed button
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:64 (IsoTile)
- scenario: Add onClick to a standalone colored tile with no title or name and no children. The props type accepts it, and the only content is three unlabelled shapes. Keyboard and screen reader users encounter a button with no accessible name.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pickable variant does not require a naming prop
- confidence: sure

## Changing shelf spacing remounts the focused tile
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:61 (TileShelf)
- scenario: Focus the second tile in a group and change gap from 2 to 4. Its x coordinate changes and React replaces its keyed element, losing keyboard focus although the item is still present. Changing a layout prop should preserve focus on that tile.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: React identity includes layout coordinates
- confidence: sure

## Wide shelf labels overlap adjacent groups
- where: packages/ui/src/components/IsoTile/tileShelfLayout.ts:32 (shelfLayoutFor)
- scenario: Give two adjacent one-item groups the label 'WWWWWWWWWW' in the default 10px sans-serif font. The layout allows 60 units per label and leaves 14 between groups, so the centers are 74 units apart. Ten uppercase W glyphs occupy about 90–100 units and the visible labels overlap even though each group is supposed to reserve enough room for its label.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileShelf.module.css
- size: design
- cause: fixed average glyph width used as actual label width
- confidence: likely

## The trailing caption starts within the reserved axis span
- where: packages/ui/src/components/IsoTile/tileStacksLayout.ts:28 (stacksLayoutFor)
- scenario: Open the Passes story with seven columns and span 10. Its trailing caption starts at x=272 while the axis runs to x=380, so the caption occupies the area above future columns 8–10. The prop describes a label after the last column, and the span reserves that space for additional columns.
- evidence: read
- severity: low
- fix:
- size: line
- cause: caption anchored to the loaded count instead of the axis span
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
