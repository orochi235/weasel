---
'@weasel-js/clock': minor
---

`Clock.horizon` is the earliest time a clock can go back to, which for one with a `mix` is as far as its history reaches.

`ClockHandle.restart` takes a second argument, the `elapsed` to start over from, and makes the mix again where its history does not reach there:

```ts
if (clock.elapsed <= clock.horizon) handle.restart(-1, clock.duration);
```

<!-- entry: rank=5 api -->
