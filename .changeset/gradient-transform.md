---
'@weasel-js/paint': minor
'@weasel-js/renderer': minor
'@weasel-js/core': minor
'@weasel-js/svg': minor
'@weasel-js/pdf': minor
'@weasel-js/ui': minor
'@weasel-js/diagram': minor
---

A radial or conic gradient takes a `transform`, so it can be an ellipse or an uneven sweep

`transform` is the linear map `[a, b, c, d]` a pattern paint already takes, applied about the gradient's `center`:

```ts
{ kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: 20, transform: [2, 0, 0, 1], stops }
```

Both backends, text, PDF, and SVG draw it. SVG writes it as `gradientTransform`, and import reads any
`gradientTransform`, on a linear gradient too. A skewed or unevenly scaled group baked into its children
stretches their gradients with it.

<!-- entry: rank=10 new api visual data -->
