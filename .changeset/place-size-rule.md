---
'@weasel-js/editing': major
---

Click placement judges a size as asked, places axis-aligned lines, and gives a line no minimum

`place` now refuses a size that is zero, negative, or not finite on either side before `minSize` floors it, where it used to place the floored size. A `line` may be 0 on one side, never both. A `line` or `pencil` is no longer floored to `minSize` and no longer carries it, as for a drag.

```ts
// Places nothing now: give the size you mean.
{ kind: 'rect', size: { width: 0, height: 40 }, minSize: { width: 20, height: 20 } }
// Places a horizontal line now.
{ kind: 'line', size: { width: 100, height: 0 } }
```

<!-- entry: breaking fix -->
