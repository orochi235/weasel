## Hover and keyboard focus share one trace, so a pointer leaving any tile clears the focused tile's trace (and blur clears a hovered one)
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:60 (TileShelf), packages/ui/src/components/IsoTile/TileStacks.tsx:68 (TileStacks)
- scenario: with `onPick`, Tab onto tile A (onFocus traces A, the other groups fade, A is outlined). The mouse then crosses tile B and leaves it: onPointerEnter traces B, onPointerLeave sets `null`, and the chart shows no trace while focus is still on A. The reverse happens too: the pointer rests on tile C while focus leaves A, and onBlur clears C's trace under the cursor. What should happen: the trace falls back to whatever is still focused or hovered, not to `null`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/IsoTile/useTrace.ts
- size: function
- cause: one setter for two sources, with no memory of the other
- confidence: sure

## Holding Space or Enter on a tile fires onPick on every key repeat
- where: packages/ui/src/components/IsoTile/IsoTile.tsx:55 (IsoTile press)
- scenario: focus a pickable tile and hold Space. Every auto-repeated keydown calls `onClick`, so `onPick` fires many times. A native button activates once, on Space keyup, and ignores repeats. What should happen: skip `e.repeat`, and fire Space on keyup.
- evidence: read
- severity: low
- size: line
- cause: activates on keydown with no repeat guard
- confidence: sure

## In TileStacks, the tiles drawn after a focused tile cover most of its focus ring
- where: packages/ui/src/components/IsoTile/IsoTile.module.css:17 (.pickable:focus-visible .face), packages/ui/src/components/IsoTile/TileStacks.tsx:64
- scenario: a TileStacks with `onPick` and a column two or more tiles tall. Tab to a lower tile. The ring is a stroke on its own faces, but the tile above is drawn later: its front rect (height 7) and side cover the lower tile's top face (depth 8) and the upper part of its side, so the ring shows only along the bottom and left. TileShelf draws an outline after every tile for exactly this reason (TileShelf.tsx:70); TileStacks has no outline. What should happen: TileStacks draws the focused or traced tile's outline last, as the shelf does.
- evidence: read
- severity: low
- fix: packages/ui/src/components/IsoTile/TileStacks.tsx
- size: function
- cause: the stacks chart lacks the shelf's outline drawn last
- confidence: likely

## An empty shelf group still takes up room and gets a label in the wrong place
- where: packages/ui/src/components/IsoTile/tileShelfLayout.ts:33 (shelfLayoutFor)
- scenario: a group with `items: []`. Its `end` is `start - gap + depth`, so it adds `depth - gap + groupGap` of room with nothing in it, and its label is centered at `start + (depth - gap)/2`. A shelf whose groups are all empty gets a width of `depth - gap` (4 at the defaults) rather than 0. What should happen: an empty group adds no tile room (end = start), or the layout skips it.
- evidence: read
- severity: low
- size: line
- cause: adds depth and subtracts gap without checking for an empty group
- confidence: sure

## A key that appears in two shelf groups fades neither group, but only the first one's tile is outlined
- where: packages/ui/src/components/IsoTile/TileShelf.tsx:51 (tracedTile)
- scenario: the same key appears in groups b1 and b2 (a TileItem key "identifies the item across charts", and nothing forbids repeating it on a shelf). Tracing it marks both groups `data-traced` (line 56), but `.find` outlines only b1's tile. What should happen: every tile carrying the key is outlined, or the shelf documents that keys are unique.
- evidence: read
- severity: low
- size: function
- cause: `find` used where a filter is needed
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
