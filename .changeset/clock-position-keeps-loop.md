---
'@weasel-js/clock': minor
'@weasel-js/labkit': patch
---

A clock reopened from `clockPosition` keeps a loop set since its declaration, such as a transport's loop toggle.

It opens in the pass it stood in.

`ClockPosition` gains `loop`, present when the clock's loop differs from the declared one, and `clockPosition` takes the declared loop as a fourth argument (default `false`):

```ts
clockPosition(clock, spec.duration, spec.origin, spec.loop);
```

<!-- entry: fix api data -->
