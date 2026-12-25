---
"@weasel-js/paint": minor
"@weasel-js/core": minor
---

A gradient can send its hue the longer way around the wheel, with `hue: 'longer'`.

```ts
{ kind: 'linear-gradient', from, to, stops, interpolate: 'oklch', hue: 'longer' }
```

It applies in the spaces that have a hue, `'oklch'` and `'hsl'`, and to the whole gradient.

<!-- entry: rank=10 new api -->
