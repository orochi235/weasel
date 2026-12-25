---
"@weasel-js/paint": minor
"@weasel-js/core": minor
---

A gradient stop can ease the way into it, with `ease`.

```ts
stops: [
  { offset: 0, color: '#f00' },
  { offset: 1, color: '#00f', ease: 'ease-in' },
]
```

An `ease` is a blits easing as data: a name, `{ steps }`, `{ bezier }`, or `{ linear }`. One that cannot be drawn draws as none.

<!-- entry: rank=10 new api -->
