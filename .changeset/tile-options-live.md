---
'@weasel-js/core': minor
'@weasel-js/routing': minor
---

`TileOptions.live(data)` draws a tiled layer live for a frame, and `DebugSink.wantsNodeRecords()` says whether a sink records painted nodes

A layer that needs what only a live draw gives for a frame answers `live` from the data its `draw` is handed:

```ts
layer.tiles = { ...opts, live: (data) => needsLiveFrame(data) };
```

A sink that does not answer `wantsNodeRecords` is taken to want node records.

<!-- entry: api -->
