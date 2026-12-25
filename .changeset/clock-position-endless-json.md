---
'@weasel-js/clock': major
---

A clock made endless at runtime reopens endless from a position stored as JSON: `ClockPosition.duration` is `number | null`, where null is a run made endless since.

`clockPosition` writes `duration: null` rather than `Infinity`, which JSON turned into null and a reopen read as the declared duration, and records an endless `loop` as `true`. Code that reads `duration` off a position handles null:

```ts
// before
const ms: number | undefined = position.duration;
// after
const ms = position.duration === null ? Infinity : position.duration;
```

<!-- entry: breaking fix data -->
