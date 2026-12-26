---
'@weasel-js/audio': major
---

A pattern event that mixes kinds, such as a buffer hit given a `length` gate, no longer type-checks.

`PatternHit`, `PatternNote` and `PatternNoise` declare one another's fields as `?: undefined`. A hit plays to its end,
so drop a `length` from it; a note takes no `rate` or `loop`.

```ts
// before: compiled, and the gate did nothing
{ step: 0, sound: kick, length: 0.5 }
// after
{ step: 0, sound: kick }
```

<!-- entry: breaking fix -->
