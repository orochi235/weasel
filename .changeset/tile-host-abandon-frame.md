---
'@weasel-js/core': minor
---

`TileHost` gains `abandonFrame()`, and a tiled canvas whose frame build throws retries with a whole bake budget and keeps every layer's tiles.

A canvas, a render worker and `drawLayers` call it where a build throws, in place of `endFrame()`. A host you build by hand that keeps nothing per frame can leave it out:

```ts
try {
  commands = build(host);
} catch (e) {
  host.abandonFrame?.();
  throw e;
}
host.endFrame();
```

<!-- entry: api fix -->
