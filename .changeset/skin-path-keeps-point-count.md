---
'@weasel-js/animator': major
---

`skinPath` keeps the commands and points of the path it bends, so a baked path still fits its skin

A path that draws before its first `M` is no longer given an `M` when its points move far; it keeps its bind origin, or none. Code that read the start of such a result from its first point reads it from the origin instead:

```ts
const start = out.origin ?? { x: 0, y: 0 };
```

<!-- entry: breaking fix data -->
