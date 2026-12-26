---
'@weasel-js/tiles': major
---

`TileCache.put` answers `HeldTile | undefined`: the tile held after the replaced payload's release, or nothing if the release freed it.

It takes an optional `dirtiedAt` that installs the tile already stale, and `TilePyramid` uses it so a bake an edit met
stays stale when the release of the payload it replaces throws or clears the cache. Code that read the result of
`put` checks it first:

```ts
const tile = cache.put(key, payload, frame, now);
if (tile) tile.drawnAt = frame;
```

<!-- entry: breaking fix api -->
