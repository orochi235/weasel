---
'@weasel-js/geom': minor
---

`snipPathAt` takes a per-axis `scale`, so its `radius` and its choice of the nearest segment can be measured in screen pixels

```ts
snipPathAt(path, cutters, probe, { radius: 6, scale: view.scale });
```

<!-- entry: api -->
