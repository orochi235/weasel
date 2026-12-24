## Removing pickability can leave a tile traced by stale focus
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:64 (IsoTile)
- scenario: Focus a tile in a pickable shelf, then remove the shelf's onPick callback while keeping the same groups. The SVG group remains mounted, but loses its focusability and its blur handler together. Focus cleanup runs only on unmount, so the chart can retain the old focus key and restore its outline even after the pointer enters and leaves a different tile.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus cleanup is tied to element lifetime rather than pickability
- confidence: sure

## Wide group labels overlap their neighbors
- where: packages/ui/src/components/IsoTile/tileShelfLayout.ts:32 (shelfLayoutFor)
- scenario: Put two one-tile groups labeled WWWWWWWW side by side. Each gets 48 units for its label plus the 14-unit gap, but eight uppercase W glyphs at 10px in a typical proportional sans-serif font are about 75 units wide. The centered labels overlap and the outer text extends beyond the chart's reserved width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx
- size: design
- cause: average character width used as a layout bound
- confidence: likely

## Leaving a second chart clears the first chart's still-focused trace
- where: packages/ui/src/components/IsoTile/useTrace.ts:18 (useTrace)
- scenario: Wire a pickable TileStacks and a TileShelf to the same traced state and setter as in SharedTrace. Tab to a stack tile, hover a different shelf tile, then move the pointer off the shelf without moving keyboard focus. The shelf publishes null because it holds no focus of its own. Both charts clear the trace even though the original stack tile remains focused and should regain the trace.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx, packages/ui/src/components/IsoTile/TileStacks.stories.tsx
- size: design
- cause: hover and focus arbitration is local to each chart even when the trace is shared
- confidence: sure

## Moving an existing tile within its chart drops keyboard focus
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:61 (TileShelf), packages/ui/src/components/IsoTile/TileStacks.tsx:70 (TileStacks)
- scenario: Tab to a pickable tile, then insert an item before it in the same shelf group or below it in the same stack. The focused item's key and callback still identify the same item, but its x or level changes the React key. React removes the focused group, cleanup clears its focus trace, and the replacement group does not receive focus. In the shelf, changing an earlier group's label width can cause the same loss even without changing any items.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: React identity includes mutable layout position
- confidence: sure

## Trace callbacks fire when the effective key stays the same
- where: packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)
- scenario: Focus tile A, then move the mouse over A and away while keeping focus on it. The effective trace stays A, but onTrace receives A on focus, again on pointer enter, and again on pointer leave. A caller using the documented key-change callback to record changes gets three entries for one change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: every source update is published without comparing the resolved key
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

<!-- done: 5 findings, files read: 16 -->
