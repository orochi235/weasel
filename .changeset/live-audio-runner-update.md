---
"@weasel-js/diagram": minor
---

A live audio runner's new `update({ pipeline, sources })` brings a pipeline and its sources to the graph in one edit, and `useFollowAudioRunner` uses it.

A render that adds a file stage and a new buffer together now builds that stage once, with the new buffer, rather than opening the old buffer first and crossfading it out. `setPipeline` and `setSources` still work, each as an `update` of one.

```ts
runner.update({ pipeline: withFile, sources: { audio } });
```

<!-- entry: fix api -->
