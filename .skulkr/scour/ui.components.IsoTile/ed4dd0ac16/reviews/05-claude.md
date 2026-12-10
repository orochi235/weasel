## A pickable tile with no `title` is an unnamed button
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:58 (IsoTile)
- scenario: `<TileShelf onPick={…} groups={[{ …, items: [{ key: 'd2' }] }]}>` (the SharedTrace story's shelf items have no title). The tile gets `role="button"`, `tabIndex=0`, and `aria-label={undefined}`. It has no `<title>` child either, so a screen reader announces a nameless "button". The props say the tile is "a button named by its `title`", but nothing requires a title or falls back to anything. It should fall back to a name (the item's key, or one the chart passes in), or a pickable item should require a title.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/IsoTile.tsx, packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx
- size: function
- cause: optional accessible name on a focusable button
- confidence: sure

## A trace sticks after the hovered or focused tile unmounts
- where: packages/ui/src/components/IsoTile/useTrace.ts:6 (useTrace); packages/ui/src/components/IsoTile/TileShelf.tsx:62, packages/ui/src/components/IsoTile/TileStacks.tsx:68
- scenario: The pointer rests on (or keyboard focus sits on) a tile, and the data then changes so that tile goes away. For example, an item moves from group `b3` to `done` on a live shelf, which remounts it under a different `<g>`, or a column's items get replaced. React fires no `onPointerLeave` or `onBlur` for an element it removes, so `setTraced(null)` never runs. The uncontrolled chart keeps `own` set to the old key, and in controlled mode the caller never hears `onTrace(null)`. The other tiles stay faded and the stale key stays outlined until the user hovers some other tile. Unmounting the traced tile should clear the trace.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/IsoTile.tsx
- size: function
- cause: trace cleared only by leave/blur events that removal never fires
- confidence: likely

## Hover ending clears a trace that keyboard focus still holds
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:62 (TileShelf tile handlers); same at packages/ui/src/components/IsoTile/TileStacks.tsx:68-69
- scenario: With `onPick`, tile A is focused by Tab, which traces A. The mouse then passes over tile B and leaves it: `onPointerLeave` → `setTraced(null)`. Nothing is traced now, although A still has focus and its focus ring is drawn. Hover and focus write one slot with no priority between them. When the hover ends, the trace should fall back to the focused key.
- evidence: read
- severity: low
- size: function
- cause: hover and focus share one trace slot with no fallback
- confidence: sure

## TileShelf outlines only the first tile of a key that appears in two groups
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:52 (tracedTile)
- scenario: `TileItem.key`'s doc says "tracing one key lights every tile carrying it". On a shelf where key `d4` appears in both group `b1` and group `done`, tracing `d4` marks both groups `data-traced`, so both keep their colors. But `.find` returns only the first tile, so only the `b1` tile gets the outline. The two places answer "which tiles are traced" differently. Either every matching tile is outlined, or the docs say a key appears once on a shelf.
- evidence: read
- severity: low
- size: line
- cause: `find` where the group test uses `some`
- confidence: sure

## TileStacks sizes its chart and trailing label from `pitch` alone, ignoring tile width and depth
- where: packages/ui/src/components/IsoTile/tileStacksLayout.ts:25-34 (stacksLayoutFor)
- scenario: The last column's tile reaches `colX(span) + tileWidth + depth`, but `width` is `span * pitch` and `trailingX` is `columns.length * pitch + 6`. With `tileWidth={40}` and the default pitch (38) and depth (8), each tile is 48 wide. The last stack overflows the viewBox by 10 units, which `overflow: visible` paints over whatever sits to the right of the chart, and the trailing label is drawn over the last stack. The defaults clear it by 2 units only because 28 + 8 < 38. Width and `trailingX` should be measured from the last column's right edge, `colX(n) + tileWidth + depth`.
- evidence: read
- severity: low
- size: line
- cause: extent computed from pitch, not tile extent
- confidence: sure

## Files read
packages/ui/src/components/IsoTile/IsoTile.module.css
packages/ui/src/components/IsoTile/IsoTile.stories.module.css
packages/ui/src/components/IsoTile/IsoTile.stories.tsx
packages/ui/src/components/IsoTile/IsoTile.tsx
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

<!-- done: 5 findings, files read: 15 -->
