---
'@weasel-js/audio': minor
---

`createScheduler` takes a `canFire` option, asked before a pass fires anything and before each callback

While it returns false nothing fires and every unfired event stays queued, in booking order.

```ts
const scheduler = createScheduler({ now, setTimer, clearTimer, canFire: () => ctx.state !== 'closed' });
```

<!-- entry: api -->
