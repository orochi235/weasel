---
"@weasel-js/diagram": major
---

`DiagramViewApi.worldAt` returns `null` while the canvas is not mounted, rather than handing back the client point as if it were a world point.

Its return type is now `Vec2 | null`, so a caller checks for `null` as it already does for `visible()` and `rectOf()`:

```ts
const at = view.worldAt(e.clientX, e.clientY);
if (at) insertAt(at);
```

<!-- entry: breaking fix api -->
