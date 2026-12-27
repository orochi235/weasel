## A trim callback can empty the pyramid without leaving work pending

- where: packages/tiles/src/pyramid.ts:188 (TilePyramid.run)
- scenario: Use the release callback from pyramidClear.test.ts that calls clear once during trim. With fades off and all visible bakes complete, the trim releases an unused tile, the callback clears the cache, and the picture is rebuilt empty. Pending was computed while the visible tiles were still held and can stay zero, so a caller following the frame's redraw contract stops before rebaking the visible tiles.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pending computed before reentrant release callbacks
- confidence: sure

## Turning tile fades off and back on can make a fully visible tile disappear again

- where: packages/tiles/src/pyramidPicture.ts:146 (Painter.draw)
- scenario: The layer host reads live fade preferences through its fadeMs getter. Bake a visible tile at time 1000 while fades are off, then enable a 160 ms fade at time 1040 while still on the same level. The tile was shown at full opacity but has no recorded fade, so it drops to 25% and blends with a stand-in or empty space. The same regression occurs when a tile first shown at full opacity with a short duration has its duration increased past its age.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: function
- cause: fully displayed tiles leave no completed fade state
- confidence: sure

## Custom ring priorities are ignored by both loading and baking

- where: packages/tiles/src/pyramid.ts:288 (TilePyramid.bakeOrder)
- scenario: Implement a scheme by wrapping the plane scheme and scoring ring tiles for a predicted pan, so a later ring entry gets priority 10 and an earlier entry gets priority 20. The wanted contract specifies the screen tiles first and the ring afterward, and WantedTile says the lower priority bakes first. With room or time for one ring tile, the pyramid chooses priority 20. TileStream likewise queues the ring in array order and starts priority 20 first when a slot opens.
- evidence: read
- severity: low
- fix: packages/tiles/src/stream.ts
- size: function
- cause: ring scheduling uses array position instead of declared priority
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
packages/tiles/src/pyramidReclaim.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 3 findings, files read: 11 -->
