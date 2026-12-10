## A tile that unmounts while hovered or focused leaves its key traced forever
- where: packages/ui/src/components/IsoTile/useTrace.ts:5 (useTrace); packages/ui/src/components/IsoTile/TileStacks.tsx:65, packages/ui/src/components/IsoTile/TileShelf.tsx:59
- scenario: the pointer is over a tile (or a pickable tile has focus) when `columns`/`groups` change and that tile is removed. React fires neither `onPointerLeave` nor `onBlur` on unmount, so `setTraced(null)` never runs. Uncontrolled, the chart's own state keeps the key: when the key comes back (a later pass sees it again), its tiles light and the others fade with nothing hovered. Controlled, `onTrace` never hears `null`, so a shared trace keeps a sibling chart faded. It should clear the trace when the traced tile goes away.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/IsoTile.tsx
- size: function
- cause: trace cleared only by leave/blur events, no unmount cleanup
- confidence: likely

## Hover and keyboard focus share one trace slot, so leaving any tile clears a focused tile's trace
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:58 (TileShelf), packages/ui/src/components/IsoTile/TileStacks.tsx:64 (TileStacks)
- scenario: with `onPick`, Tab to tile A (trace A). The mouse then crosses tile B: enter sets B, leave sets `null`. Tile A still has focus and its focus ring, but nothing is traced and the chart shows no fade. The docs say a focused tile traces its key. Leaving a hover should fall back to the focused tile's key, not to `null`.
- evidence: read
- severity: low
- size: function
- cause: one state written by two independent sources
- confidence: sure

## A pickable tile without `title` is an unnamed button
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:59 (IsoTile)
- scenario: `TileItem.title` is optional, and the TileShelf story's `done` group omits it. With `onPick` set, each such tile becomes `role="button" tabIndex=0` with `aria-label={undefined}` and no `<title>`. A screen reader announces just "button". The charts could name it by `item.key` when `title` is absent.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/TileShelf.tsx, packages/ui/src/components/IsoTile/TileStacks.tsx
- size: line
- cause: no fallback accessible name
- confidence: sure

## TileShelf outlines only the first tile of a key that stands in more than one group
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:48 (TileShelf, `tracedTile`)
- scenario: the same key appears in groups b1 and b2. Tracing it marks both groups `data-traced` so neither fades, but `.find` returns one tile, so only b1's tile gets the outline. `TileItem.key` says tracing a key "lights every tile carrying it". Either outline every match, or document that a key appears once per shelf.
- evidence: read
- severity: low
- size: function
- cause: find instead of filter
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

<!-- done: 4 findings, files read: 15 -->
