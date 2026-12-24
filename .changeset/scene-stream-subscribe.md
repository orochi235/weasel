---
"@weasel-js/core": minor
---

`SceneStream` has `subscribe(listener)`, called each time its `stats()` have changed and settled.

A cell's nodes reach the scene before the stream counts the cell, and a cell with no nodes changes the scene not at all, so a readout of `stats()` subscribes to the stream rather than the scene:

```ts
const stream = useSceneStream(scene, source);
useEffect(() => stream.subscribe(() => setStats(stream.stats())), [stream]);
```

The handle `useSceneStream` returns keeps its listeners through a StrictMode rerun and a new `source`.

<!-- entry: api new -->
