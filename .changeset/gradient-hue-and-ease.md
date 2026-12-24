---
"@weasel-js/paint": minor
"@weasel-js/core": minor
---

A gradient can send its hue the longer way around, and ease the way into each stop.

```ts
{ kind: 'linear-gradient', from, to, interpolate: 'oklch', hue: 'longer', stops: [
  { offset: 0, color: '#f00' },
  { offset: 1, color: '#00f', ease: 'ease-in' },
] }
```

`interpolate` also takes `'hsl'` and `'srgb-linear'`. An `ease` is a blits easing as data: a name, `{ steps }`, `{ bezier }`, or `{ linear }`. `isPaint` refuses a gradient whose `hue` or `ease` is not one that can be drawn, and such an `ease` draws as none.

<!-- entry: rank=10 new api -->
