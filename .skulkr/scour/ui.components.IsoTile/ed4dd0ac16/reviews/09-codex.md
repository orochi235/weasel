## Disabling picking can leave a tile's focus trace stuck
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:64 (IsoTile)
- scenario: Tab to a tile in a chart with onPick, then remove onPick while keeping that tile mounted → the tile loses its blur handler along with its tabindex, so a subsequent focus move cannot release its trace. The trace should clear when the tile stops accepting focus.
- evidence: read
- severity: medium
- size: function
- cause: focus cleanup only runs on blur and unmount
- confidence: sure

## A direct pickable tile can render an unnamed button
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:64 (IsoTile)
- scenario: Add onClick to the Flat story's tile and omit title → the group becomes a tab stop with role button and no accessible name. The pickable form should require a name or title so the button can be identified.
- evidence: read
- severity: medium
- size: design
- cause: button naming props are optional even when onClick is supplied
- confidence: sure

## Changing shelf spacing remounts focused tiles
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:61 (TileShelf)
- scenario: Focus the second tile on a pickable shelf and change gap from 2 to 4 while retaining the same groups and items → the tile's x changes its React key, replacing the button and losing focus and its focus trace. Moving the same tile should preserve its focus.
- evidence: read
- severity: medium
- size: function
- cause: reconciliation key includes the layout coordinate
- confidence: sure

## Shelf labels can overlap adjacent groups at normal font sizes
- where: packages/ui/src/components/IsoTile/tileShelfLayout.ts:32 (shelfLayoutFor)
- scenario: Give adjacent groups one tile apiece and wide-letter labels such as “MWWMWWMWWMWW”, with groupGap set to 2 for a compact shelf → the fixed six units per character underestimates the labels' rendered widths, so they overlap even though the group layout promises room for wider labels.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx
- size: design
- cause: layout substitutes character count for rendered label width
- confidence: likely

## A shared trace can clear while another chart is still hovered
- where: packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)
- scenario: Wire the shelf and stacks to one traced state and setter as in SharedTrace, with picking enabled in the stacks. Tab to a stack tile, hover a shelf tile, then Tab out of the stacks while keeping the pointer on the shelf → stacks publishes null on blur and clears the shelf highlight. The hovered shelf tile should stay traced.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx, packages/ui/src/components/IsoTile/TileStacks.stories.tsx
- size: design
- cause: shared setter receives independently resolved keys without interaction ownership
- confidence: sure

## Removing a controlled trace discards an active hover
- where: packages/ui/src/components/IsoTile/useTrace.ts:22 (useTrace)
- scenario: While a chart is controlled, hover a tile and have the parent reflect its key. Then omit traced to let the chart track itself without moving the pointer → the highlight changes to the initial null or an earlier uncontrolled value. It should continue showing the currently hovered tile.
- evidence: read
- severity: low
- size: line
- cause: local trace state stops updating in controlled mode
- confidence: sure

## The trace callback fires even when the effective key stays the same
- where: packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)
- scenario: Hover one tile and Tab to focus another tile in the same chart → onTrace receives the hovered key a second time even though hover still wins. A consumer using the documented change callback to announce transitions gets an extra announcement for an unchanged trace.
- evidence: read
- severity: low
- size: line
- cause: setter emits without comparing the previous effective key
- confidence: sure

## A trailing label can extend back over the stacks in right-to-left layouts
- where: packages/ui/src/components/IsoTile/TileStacks.module.css:26 (.trailing)
- scenario: Render the Passes story in a right-to-left container with an Arabic trailing label → SVG's default start anchor extends the text left from trailingX, over the final stacks, while the layout budgets the label's room to the right. The label should occupy the reserved room.
- evidence: read
- severity: medium
- size: line
- cause: direction-sensitive text anchor with fixed left-to-right geometry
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
