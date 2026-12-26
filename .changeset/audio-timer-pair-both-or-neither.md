---
'@weasel-js/audio': major
---

An audio engine, insert chain or patch graph given only one of `setTimer` and `clearTimer` throws a `TypeError`, and a timer that fails to cancel no longer ends a later wait.

Pass both halves of a custom timer, or neither:

```ts
createAudioEngine({ setTimer: (cb, ms) => myClock.after(ms, cb), clearTimer: (h) => myClock.cancel(h) });
```

<!-- entry: breaking fix -->
