## Evicting a bake from the polling ledger loses its spatial invalidation history
- where: packages/tiles/src/bakeLedger.ts:45 (BakeLedger.ask)
- scenario: An async baker leaves more requests outstanding than the polling limit during a pan. Edit one region, then revisit a trimmed tile somewhere else with its original bake ready. The unrelated edit marks the returned payload stale and schedules a redundant rebake, although the same edit would leave that tile fresh if it were still in the polling ledger.
- evidence: read
- severity: low
- fix:
- size: design
- cause: trimmed requests fall back to a global edit timestamp
- confidence: sure

## Cache insertion can return a payload that its release callback already freed
- where: packages/tiles/src/cache.ts:100 (TileCache.put)
- scenario: Replace a held tile while its old payload's release callback clears the cache as part of teardown. The replacement is freed by clear, then put returns it as the held tile. A caller using the documented return value receives an already released resource where no held tile should be returned.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: insertion falls back to the detached entry after reentrant removal
- confidence: sure

## Cache trimming can evict a tile pinned during a release callback
- where: packages/tiles/src/cache.ts:148 (TileCache.trim)
- scenario: Trim a cache that is two tiles over its count bound. The first eviction's release callback promotes the next candidate to the floor using pinFloor. Trim still evicts that candidate instead of preserving the new floor and choosing another victim.
- evidence: read
- severity: low
- fix:
- size: line
- cause: eviction eligibility is checked only when building the snapshot
- confidence: sure

## The destination's unused ring can force a coarser stream level
- where: packages/tiles/src/stream.ts:86 (TileStream.update)
- scenario: Use 256-unit plane tiles at level 0 with maxHeld 9 and predict a destination box [10, 10, 300, 100]. The two visible destination tiles fit, but its default ring makes 12 keys. The destination is picked at level -1 and only that coarser tile is loaded. Setting ring to 0 on the same destination loads both level-0 keys even though the destination ring is always discarded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lookahead coarsening counts tiles that lookahead never requests
- confidence: sure

## Disposal can recursively notify the callback that requested it
- where: packages/tiles/src/stream.ts:140 (TileStream.dispose)
- scenario: An onChange listener calls dispose when inFlight and waiting reach zero, to tear down a stream after a one-shot load. Disposal clears the counters and calls onChange again. The listener calls dispose again with the same settled counts until the stack overflows. A second disposal should have no lifecycle work left.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: disposal ignores the disposed flag on entry
- confidence: sure

## Failed wanted tiles disappear from the waiting count until the next update
- where: packages/tiles/src/stream.ts:56 (TileStream.waiting)
- scenario: With one visible key and no ring, let its request fail once. At onChange, count, inFlight, and waiting are all zero even though the key is still wanted and requires another update to retry. A reader using the documented count of wanted keys that are neither held nor loading sees the same settled counters as an empty view.
- evidence: read
- severity: low
- fix:
- size: design
- cause: waiting counts runnable queue entries only
- confidence: sure

## A collapsed viewport can still request a full ring of tiles
- where: packages/tiles/src/scheme.ts:124 (createPlaneScheme.wanted)
- scenario: A canvas reported with width zero during layout supplies a box such as [10, 10, 10, 250]. keysMeeting and shownCount correctly find no visible tiles. wanted expands the box before testing for the ring and now returns tiles around an empty viewport. The scene-stream adapter passes collapsed dimensions through to the scheme and can start loads for this hidden view.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ring expansion revives a zero-area view
- confidence: sure

## Trimming before returning a frame can free tiles that frame still draws
- where: packages/tiles/src/pyramid.ts:192 (TilePyramid.run)
- scenario: After a pan leaves the cache over its limit, release an unused payload during trim. If release also clears the pyramid during teardown, it frees the drawn tiles already captured by pictureOf. run then returns those freed payloads as valid draws to its caller.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: design
- cause: frame captures payloads before invoking reentrant release
- confidence: sure

## The byte cap can coarsen a view by counting its visible floor tiles twice
- where: packages/tiles/src/pyramidLevel.ts:68 (levelUnderBytes)
- scenario: With 256-unit tiles, use [10, 10, 400, 100] for both the content bounds passed to planeFloor and a level-0 view. Its two floor keys are the same two keys on screen. With four tile payloads' worth of bytes available, the two screen tiles and two stand-in slots fit, yet the planner charges for six payloads and chooses level -1.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: floor and screen reservations assume disjoint tile identities
- confidence: sure

## An oversized prefetch can be baked and evicted on every frame
- where: packages/tiles/src/pyramid.ts:157 (TilePyramid.run)
- scenario: Use a top-level plane scheme with one visible tile, a ring, no floor, and fadeMs 0. With a 3 MiB cap and no fixed bytesPerTile, let the visible payload take 1 MiB and the nearest ring payload take 3 MiB, as with variable-sized payloads. Once the visible tile is held, its 1 MiB size admits that ring tile. Trim protects the visible tile and drops the ring payload. The next frame sees the same 1 MiB estimate and repeats the bake and eviction even if the view never moves.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: prefetch admission forgets actual sizes of rejected payloads
- confidence: sure

## A zoom-out fade can keep showing an edited fallback after the visible tile rebakes
- where: packages/tiles/src/pyramidPicture.ts:95 (Painter.atLevel)
- scenario: While showing level 1, zoom out to level 0 and pan to a spot with a cached, stale level -1 ancestor and no held finer children. Give the frame enough budget to bake the visible level-0 tile, but not the ancestor. The level-1 side of the transition takes the no-path fallback. At the start of the transition the new tile contributes zero and the stale ancestor supplies the entire spot, despite the rule in atLevel to show a fresh visible tile immediately over an edited fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: finer-picture fallback bypasses fresh-tile interception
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

<!-- done: 11 findings, files read: 11 -->

