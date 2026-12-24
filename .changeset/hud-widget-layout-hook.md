---
'@weasel-js/hud': minor
---

A HUD widget can settle its geometry for the canvas size before anything is painted, through an optional `layout(dims)`.

The HUD layer calls `layout` on every showing widget ahead of the content pass, so a window pulled back onto a narrowed canvas has its content clipped where its frame is drawn in that same frame.

```ts
const widget: Widget = {
  // …
  layout({ width, height }) { /* hold bounds on a canvas of this size */ },
};
```

<!-- entry: api fix -->
