## Changing an earlier shelf group drops keyboard focus from a later tile
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:61 (TileShelf)
- scenario: Focus a pickable tile in the second group, then append an item to the first group. The second group's tile moves horizontally, changing its React key and replacing the focused element. The same item should retain focus and its trace after the layout update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: React identity derived from layout coordinates
- confidence: sure

## Disabling picking can leave a tile's focus trace active
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:64 (IsoTile)
- scenario: Focus a tile with Tab, then remove the chart's onPick while keeping the tile mounted. IsoTile removes its blur handler along with its tabindex while the held ref still records focus. Leaving the tile can no longer clear the focused key, so the chart can continue tracing it after picking is disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus handlers removed without releasing held focus
- confidence: sure

## Wide shelf labels overlap adjacent groups
- where: packages/ui/src/components/IsoTile/tileShelfLayout.ts:32 (shelfLayoutFor)
- scenario: Put two adjacent groups with one tile each and a 16-character CJK label in each. The six-unit character estimate budgets 96 units per label. At a 10-unit font size those full-width glyphs occupy about 160 units each, so even the default 14-unit group gap cannot keep the labels apart.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx
- size: design
- cause: fixed average glyph width used as a layout bound
- confidence: likely

## Shared charts lose the focused trace when a hover in the other chart ends
- where: packages/ui/src/components/IsoTile/useTrace.ts:17 (useTrace)
- scenario: Use the SharedTrace story's shared setter and enable onPick. Tab to a shelf tile, then hover a different stack tile and move the pointer off the stack. The stack emits null because its own focus slot is empty, clearing both charts even though the shelf tile still has focus and should resume tracing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx, packages/ui/src/components/IsoTile/TileStacks.stories.tsx
- size: design
- cause: a shared key is written by independent hover and focus trackers
- confidence: sure

## A removed tile can clear its replacement's focus trace
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:86 (useHeldUntilUnmount)
- scenario: Remove a focused chart item and move focus to its successor in the parent's layout effect. The successor records its focus first. The removed tile's passive cleanup then calls onBlur, which clears the chart's focus slot even though the successor is still focused.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx, packages/ui/src/components/IsoTile/useTrace.ts
- size: function
- cause: deferred cleanup clears focus without checking ownership
- confidence: sure

## A stack tile loses keyboard focus when another item is inserted below it
- where: packages/ui/src/components/IsoTile/TileStacks.tsx:70 (TileStacks)
- scenario: Tab to the upper tile in a two-item stack and insert an item at the bottom. The upper item still exists in the same column but its level changes, so React replaces its button and keyboard focus is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: React identity derived from stack level
- confidence: sure

## Trace callbacks fire even when the traced key stays the same
- where: packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)
- scenario: Hover tile A, then Tab to B without moving the pointer. A is still traced, but onTrace emits A again on the focus event. A caller using the documented change callback to count or announce trace transitions gets an extra transition.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional notification after updating either source
- confidence: sure

## Switching to an uncontrolled trace can resurrect an old key
- where: packages/ui/src/components/IsoTile/useTrace.ts:19 (useTrace)
- scenario: Hover A in uncontrolled mode, pass traced=null to take control, then leave A and remove the traced prop. The leave updates the held hover slot but skips updating own, so switching back highlights A when no tile is hovered or focused.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uncontrolled state stops tracking input while controlled
- confidence: sure

## An empty chart loses its SVG drawing area
- where: packages/ui/src/components/IsoTile/tileStacksLayout.ts:38 (stacksLayoutFor)
- scenario: Mount a stack chart with columns=[] and no span or trailing label during the initial load, or mount a shelf with groups=[]. Both render a zero-width viewBox, which disables SVG rendering and collapses the chart's height despite a positive computed drawing height.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/TileStacks.tsx, packages/ui/src/components/IsoTile/TileShelf.tsx
- size: line
- cause: zero data width used as the SVG viewport width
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

<!-- done: 9 findings, files read: 16 -->
