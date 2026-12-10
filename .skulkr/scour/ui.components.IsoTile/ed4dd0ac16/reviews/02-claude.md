# Findings: ui.components.IsoTile

## Hovering and leaving any tile clears a trace that keyboard focus still holds
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:61 (TileShelf), packages/ui/src/components/IsoTile/TileStacks.tsx:68 (TileStacks)
- scenario: with `onPick` given, a keyboard user tabs to tile A (onFocus → trace A, focus ring on A). The mouse then passes over tile B and off it: pointerenter traces B, pointerleave sets the trace to `null`. A still has focus and its focus ring, but nothing is traced, and the trace stays null until focus moves. Hover and focus write one shared slot, and "leave" or "blur" clears it no matter which source set it. Expected: leaving a hover falls back to the focused tile's key, if there is one.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/useTrace.ts, TileShelf.tsx, TileStacks.tsx
- size: function
- cause: hover and focus share one trace slot with no fallback
- confidence: sure

## A pickable tile with no `title` is an unnamed button
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:59 (IsoTile)
- scenario: `TileItem.title` is optional, and items without one are common (TileStacks.stories' SharedTrace shelf, TileShelf.stories' `done` group). Passing `onPick` to such a chart makes every tile `role="button"` with `aria-label={undefined}` and no `<title>`, so screen readers announce a run of unnamed "button"s. The `onPick` docs promise "a button named by its `title`" but do nothing when the title is missing; no fallback such as the item's key is used.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx
- size: line
- cause: optional name, no fallback
- confidence: sure

## TileStacks: the same key twice in one column gives duplicate React keys
- where: packages/ui/src/components/IsoTile/TileStacks.tsx:65 (TileStacks)
- scenario: the docs say "a key may stand in several columns", but nothing stops the same key appearing twice in one column (for example, an item counted twice in one pass). Both tiles get the React key `${column}-${item.key}`. React warns, and on reorder it can reuse or drop the wrong tile. The stack index `k` is already available from the layout and would make the key unique.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/tileStacksLayout.ts
- size: line
- cause: React key ignores stack index
- confidence: sure

## TileShelf outlines only the first tile carrying a traced key
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:51 (TileShelf)
- scenario: `TileItem.key` is documented as "tracing one key lights every tile carrying it". If a shelf holds the key in two groups, both groups stay unfaded (`data-traced` is computed per group), but `.find` returns only the first match, so only one tile gets the outline. The second tile carrying the key looks identical to its untraced neighbors. A key twice within one group also collides on React key `item.key`.
- evidence: read
- severity: low
- size: function
- cause: find instead of filter
- confidence: sure

## TileShelf layout ignores label width, so labels overlap and overflow the SVG box
- where: packages/ui/src/components/IsoTile/tileShelfLayout.ts:25 (shelfLayoutFor)
- scenario: a group's horizontal extent comes from its tiles alone: one tile is 13 units wide, and groups are 14 apart. A one- or two-tile group labeled with an ordinary word ("pending", "blocked") centers a label wider than the group plus the gap, so it overlaps the neighboring group's label. The first and last labels also extend past x=0 and `width`. The viewBox excludes them, so they draw outside the element's layout box (through `overflow: visible`) over adjacent content, or get clipped by a scrolling ancestor.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx
- size: function
- cause: label width not reserved in layout
- confidence: likely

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
