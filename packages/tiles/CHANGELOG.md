# @weasel-js/tiles

## 2.1.0

### Minor Changes

- d855ae4: `TilePyramid.run` bakes nothing under a budget of `tiles: 0`, and still answers what to draw from the tiles it holds.
  
  <!-- entry: behavior -->
- 8aeb9d3: A tile pyramid with `bytesPerTile` picks its level by counting tiles on screen, not listing them. A view that would want millions of tiles no longer lists them all before coarsening. `TileScheme` gains an optional `shownCount(view, level)` for this, which the plane scheme implements; a scheme without it is listed at each level as before.
  
  <!-- entry: fix api -->
- a5da1e7: New package: `@weasel-js/tiles`, tile pyramids over any space, with a bounded cache, a budgeted bake order and coarser stand-ins.
  
  `createPlaneScheme(tilePx)` names plane tiles `z/x/y`; a `TilePyramid` over a scheme runs a frame with `run(view, now, bake, budget)`, baking floor tiles, then missing ones on screen, then stale ones, then the level above and a ring past the screen, and answers what to draw, a coarser tile's matching part standing in for one not yet baked. The payload is the caller's, so the same pyramid holds GPU textures, bitmaps or terrain.
  
  <!-- entry: rank=5 new api -->
- 659f682: `TileStream` loads the tiles of one level around a moving view: nearest first, a few at once, aborting what the view leaves.
  
  `new TileStream({ scheme, level, load(key, signal), release(key, payload), maxConcurrent: 4, maxHeld: 256 })`; `update(view, ahead?)` wants what `view` shows and its ring, then what `ahead` shows, and releases held tiles past `maxHeld`, the longest unwanted first. An aborted load counts against the cap until it settles.
  
  <!-- entry: new api -->

### Patch Changes

- 1b2f811: A tile whose bake callback edits the content before answering null arrives stale, so the pyramid bakes it again.
  
  <!-- entry: fix -->
- 8aeb9d3: A tile pyramid over its byte bound passes coarser levels showing as many tiles to reach one that fits.
  
  <!-- entry: fix -->
- a52a9c7: A tile cache can evict a tile that arrived this frame but was not drawn, such as a prefetch. A prefetch no longer holds the cache over its byte bound or pushes out a tile drawn on screen.
  
  <!-- entry: fix -->
- 2ab4cbd: A tile cache whose `bytesOf` throws for a replacement payload keeps the tile it already held, so the old payload still draws.
  
  <!-- entry: fix -->
- 35170b1: Clearing a tile cache or pyramid frees every tile even when a `release` callback throws. Both unpin the floor and rethrow the first error once done.
  
  <!-- entry: fix -->
- 455db3b: A tile pyramid without `bytesPerTile` stops prefetching on a cold cache once the next tile would pass its byte bound, rather than baking the whole ring.
  
  <!-- entry: fix perf -->
- 1b2f811: A tile pyramid that stopped tracking an old bake no longer marks every later tile stale after an edit. Only a tile whose own forgotten bake was asked before the edit arrives stale.
  
  <!-- entry: fix perf -->
- 1c35337: `TileHostStats.baked` counts tiles finished, a tile baked in parts once in the frame it is whole, where it counted every bake asked for; `bakeMs` times the bakes alone, not the pyramid's planning around them; and `bytes` is read after a frame that finished no tile frees the scratch buffer, so it no longer reports that buffer once it is gone. `TileFrame.baked` is documented as the bakes asked for.
  
  <!-- entry: fix -->
- 1b2f811: A tile bake that an edit met and that was polled again before the pyramid stopped tracking it arrives stale, rather than fresh.
  
  <!-- entry: fix -->
- 3308edf: A tile pyramid at its scheme's top level bakes there rather than failing while it asks for the level above, which the scheme does not have.
  
  <!-- entry: fix -->
- 185de64: A tile whose part-baked bake an edit throws away arrives fresh once its restarted bake finishes, rather than marked stale by the edit it already holds and baked a second time. `TilePyramid.restartBake(key)` tells a pyramid that a bake it is waiting on started over.
  
  <!-- entry: fix -->
- 1b2f811: A tile rebaked after arriving stale, then edited and forgotten while that rebake was out, arrives stale again rather than taken as fresh.
  
  <!-- entry: fix -->
- c2b88ae: A tile pyramid rebakes a stale tile of the level above or the ring even when its byte bound leaves no room to prefetch, since the rebake replaces a tile it holds.
  
  <!-- entry: fix -->
- a2960c8: A disposed `TileStream` no longer keeps the keys of the last view it was given.
  
  <!-- entry: fix perf -->
- 56b78ba: A `TileStream` disposed from a load's abort listener during `update` starts no further loads.
  
  <!-- entry: fix -->
- cda51d4: A `TileStream` load that was aborted and is wanted again starts in the current view's order, after nearer tiles.
  
  <!-- entry: fix -->
- 0d511a0: A tile whose bake arrives after an edit met it is listed in its frame's `stale` and counted in `pending`.
  
  A caller asking for frames while anything is pending goes on to rebake it.
  
  <!-- entry: fix -->
- 9ef7fa1: `TileCache.put` with the payload a tile already holds, such as a texture redrawn in place, keeps it rather than releasing it.
  
  <!-- entry: fix -->
- 188b314: The plane scheme's `childrenOf` throws a `RangeError` for a tile whose children's indices are not exact integers, rather than answering duplicate keys with bounds of no width.
  
  <!-- entry: fix -->
- 7f46a5c: A tile pyramid short of bytes keeps the coarsest level its scheme has tiles at, rather than stepping past it to a blank screen.
  
  <!-- entry: fix visual -->
- ca9b031: A tile whose bake answered `null` and arrives on a later frame comes in stale, and so is baked again, when an edit met it in between.
  
  <!-- entry: fix -->
- 172e019: Each draw of a pyramid frame has a `source` array of its own, so changing one draw's source in place leaves the others alone.
  
  <!-- entry: fix -->
- 1270f90: A box with a side of no length meets no tile in the plane scheme's `keysMeeting` and in `boxesMeet`, whether it lies inside a tile or on a tile's edge.
  
  <!-- entry: fix -->
- 5d8bb92: A tile fading in after a zoom out fades over the finer tiles that stood in for it, rather than over the blurrier coarse one.
  
  <!-- entry: fix visual -->
- f6cdef9: `TilePyramid` finds finer stand-ins for a missing tile by following the tiles it holds, so a sparse deep tile under a large `finerLevels` no longer stalls a frame.
  
  <!-- entry: fix perf -->
- ae765bd: Finer tiles standing in for a missing one carry on their own fade-in instead of jumping to full opacity when the view zooms out.
  
  <!-- entry: fix visual -->
- 2e4af1d: `TilePyramid` keeps drawing finer tiles that had already faded in while a coarser stand-in above them fades in, rather than hiding them behind it.
  
  <!-- entry: fix visual -->
- c07152d: A tiled layer zoomed in past its stand-in search draws the floor's coarse tiles under spots not yet baked, not empty spots.
  
  <!-- entry: fix visual -->
- b3dcf0e: `planeFloor` holds a horizontal or vertical line far from the origin in at most `floorTiles` tiles a side, not hundreds.
  
  <!-- entry: fix perf -->
- 7c1b082: `planeFloor` given a fractional `floorTiles` holds the content in no more tiles a side than the limit's whole part.
  
  <!-- entry: fix -->
- 6022135: `planeFloor` returns tiles for content of no width or height lying on a tile edge, such as a vertical line.
  
  <!-- entry: fix -->
- f6cdef9: `TilePyramid` stands a floor tile in for a coarser missing tile whatever level the floor tile is at, when the floor holds tiles at more than one level.
  
  <!-- entry: fix visual -->
- 4af6e68: A `TilePyramid` whose floor alone breaks `maxBytes` lowers its level only while that puts fewer tiles on screen, not to level -64.
  
  <!-- entry: fix -->
- c6039d4: `planeFloor` throws a `RangeError` when its `tilePx` is not the tile size of the scheme it is given.
  
  <!-- entry: fix behavior -->
- ad9fca4: `planeFloor`, and a tiled layer's `floorTiles`, throw a `RangeError` for fewer than 2 tiles a side, which no level could keep to.
  
  <!-- entry: fix behavior -->
- 9b25a85: A tile whose slow bake outlasted the pyramid's in-flight bound now arrives stale, and rebakes, when an edit was made while it was out.
  
  <!-- entry: fix visual -->
- a2b7c9b: A tile pyramid whose scheme answers a level that is not finite, such as for an infinite zoom, draws the content live instead of hanging.
  
  <!-- entry: fix -->
- c325aef: A tile whose `bake` answered null still counts in `TilePyramid.run`'s `pending`, so a caller asks for the frame that finishes it.
  
  <!-- entry: fix -->
- 6141d2b: `dirty` marks a tile touching an edit's edge stale at the deepest levels too, where a texel's pad is finer than a world coordinate can hold.
  
  <!-- entry: fix -->
- e635102: A tiled layer rebakes tiles an edit or a deps change made stale once it holds still, even when nothing else asks for another frame.
  
  A pyramid frame's `pending` now counts stale tiles still waiting out the frame they hold before rebaking.
  
  <!-- entry: fix visual -->
- b095133: A plane tile scheme zoomed past where tile indices are exact integers stays at the deepest level where they are, instead of hanging.
  
  <!-- entry: fix -->
- ed5451b: A tile rebaked while it is still fading in carries on fading, rather than jumping to full opacity.
  
  <!-- entry: fix visual -->
- 28f0b54: A `TilePyramid` under a tight `maxBytes` settles, rather than rebaking the same tiles every frame.
  
  It bakes only as much of the ring and the level above as the bound leaves room for.
  
  <!-- entry: fix perf -->
- 6ba521a: A pyramid frame's `stale` lists each stale tile once, even when a coarse tile stands in for several spots on screen.
  
  <!-- entry: fix -->
- fa1ae4d: A newly baked coarser stand-in fades in over the stand-in above it, and its frame reports `fading` until it is done.
  
  <!-- entry: fix visual -->
- b8828f3: A `TileStream` whose own level already wants more than `maxHeld` tiles for a view loads a coarser level that wants no more, as its `level` option says.
  
  <!-- entry: fix -->
- d1f1f74: A `TileStream` tile the view leaves and returns to before its aborted load settles is loaded or kept, without another `update`.
  
  <!-- entry: fix -->
- 62c6187: A `TileStream` whose `load` throws instead of returning a rejected promise reports the error to `onError` and goes on loading other tiles.
  
  <!-- entry: fix -->
- 213573d: A `TileStream` whose `release` or `onError` throws still frees that load's slot, so later loads keep starting.
  
  <!-- entry: fix -->
