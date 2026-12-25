## A backed-up floor bake can starve visible tiles indefinitely
- where: packages/tiles/src/pyramid.ts:151 (TilePyramid.run)
- scenario: Use a one-tile frame budget and a loader that returns null for the first floor tile while its request is stalled. Each frame starts by polling that same tile, consuming the whole budget. Visible tiles whose sources are available never get a bake opportunity.
- evidence: read
- severity: medium
- fix: packages/tiles/src/bakeLedger.ts
- size: design
- cause: repeated null bakes retain the head of the budget queue
- confidence: sure

## An old ledger overflow makes unrelated new tiles rebake indefinitely across pans
- where: packages/tiles/src/bakeLedger.ts:53 (BakeLedger.ask)
- scenario: Pan while enough bakes are pending to overflow both ledger maps, then edit once. For the rest of the pyramid's lifetime, the first successful bake of each previously unseen tile is marked stale even if it is synchronous and could never have been among the forgotten requests. A long pan keeps paying for these redundant rebakes, including on terrain unrelated to the edit.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: permanent global overflow watermark stands in for per-request identity
- confidence: sure

## A byte-forced downshift can stick after the finer level fits again
- where: packages/tiles/src/pyramid.ts:127 (TilePyramid.run)
- scenario: Start the plane pyramid slightly above 1 device pixel per world unit, so its initial level is 1. Choose a byte limit where the viewport needs too many level-1 tiles while straddling tile boundaries but fits at level 0. Pan at the same scale to a position where level 1 would fit. Its log scale is still within the hysteresis band for level 0, which was saved as the prior level, so the finer level is never reconsidered.
- evidence: read
- severity: low
- size: line
- cause: byte-constrained level becomes the scale hysteresis input
- confidence: sure

## Distinct scheme IDs can collapse separate quads into one
- where: packages/tiles/src/pyramidPicture.ts:150 (Painter.draw)
- scenario: Give two visible siblings IDs "a" and "a b" and their common parent the ID "b a b". When the first sibling uses the parent and the second draws itself, both produce the map key "a b a b". Their shares are combined into a quad whose bounds and source belong to only one sibling.
- evidence: read
- severity: low
- size: function
- cause: unescaped delimiter in a compound key
- confidence: sure

## A synchronous abort handler can lose a newer view update
- where: packages/tiles/src/stream.ts:88 (TileStream.update)
- scenario: Updating away from a loading tile aborts it. Its abort listener synchronously changes the view and calls update again. The inner call installs the newer wanted set and can start loads, then the outer call overwrites the wanted set and queue with its older view. The stream can load the wrong region and lose queued loads for the latest view.
- evidence: read
- severity: low
- size: function
- cause: obsolete update continues after synchronous abort callbacks
- confidence: sure

## The stream loads the projected view's prefetch ring
- where: packages/tiles/src/stream.ts:82 (TileStream.update)
- scenario: Pass an ahead view for a fling landing several tiles away. The plane scheme supplies its default ring for that view. After loading the documented current view, current ring and ahead screen, the stream issues additional loads outside both views and retains their payloads in the wanted set.
- evidence: read
- severity: low
- size: line
- cause: ahead tiles are added without filtering the ring
- confidence: sure

## A full cache blocks prefetch even when its bytes are reclaimable
- where: packages/tiles/src/pyramid.ts:139 (TilePyramid.run)
- scenario: Fill the cache across a sequence of pans, then settle somewhere with fewer screen tiles and room in the byte reservation for a ring. The cache can remain exactly at its byte cap and below its count cap with old off-screen tiles. The room calculation gives prefetch zero slots, and trim never removes the old tiles because neither cap is exceeded. Subsequent frames keep the old tiles instead of warming the current ring.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: design
- cause: prefetch prices all retained bytes as committed
- confidence: sure

## Files read

packages/tiles/src/bakeLedger.ts
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/levelFade.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/pyramidFiner.ts
packages/tiles/src/pyramidLevel.ts
packages/tiles/src/pyramidPicture.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 7 findings, files read: 10 -->
