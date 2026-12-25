---
'@weasel-js/clock': major
---

`ClockHandle.step` is read-only: it shows the step the clock opened with, which is the one `runTo` defaults to.

A different step is a different clock: open a new one with it.

```ts
// before
handle.step = 16;
// after
const next = createClock({ ...spec, step: 16 });
```

<!-- entry: breaking fix -->
