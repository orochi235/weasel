---
'@weasel-js/clock': minor
---

`positionOn(spec, at)` says where a recorded `ClockPosition` stands on a clock opened from `spec`, and whether its run reaches it.

```ts
const { at: opened, reached } = positionOn(spec, stored);
const handle = createClock(spec, opened);
if (!reached) holdPosition(handle, stored);
```

<!-- entry: new api -->
