---
'@weasel-js/svg': major
---

A CSS animation of `fill` or `stroke` on an SVG element painted `none` or a gradient switches between that paint and its keyframes' colors halfway, as browsers do.

Where a track shows the element's own paint, its value is the empty list. `svgClipBinder`'s targets take it. A target of your own for `<id>.fill` or `<id>.stroke` has to take it too, and show the element's paint:

```ts
set: (rgba) => (rgba.length === 0 ? showOwnPaint() : showColor(rgba))
```

<!-- entry: breaking fix visual -->
