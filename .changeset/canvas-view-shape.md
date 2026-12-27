---
"@weasel-js/core": minor
"@weasel-js/hud": minor
---

`<CanvasView shape="round">` cuts a view to the ellipse in its rect, and input in the corners reaches the canvas beneath.

`shape` is `'rect'` (the default) or `'round'`. A view nested in a round one is cut to it too. An interactive round loupe is such a view, so a press in a corner of its box selects what the canvas shows there.

```tsx
<CanvasView id="lens" shape="round" bounds={{ x: 40, y: 40, width: 200, height: 200 }} />
```

`createViewportLayer` takes `shape`, and `within` for the rects of round viewports around it; `ResolvableView` carries both.

<!-- entry: new api fix -->
