---
'@weasel-js/routing': minor
---

`createWheelSteps` counts wheel turns as whole steps, one per mouse-wheel notch and one per 60 px of a trackpad's travel, as tool option sizes step.

```ts
const wheelSteps = createWheelSteps<object>();
const steps = wheelSteps(session, event.deltaY); // signed as the delta is
```

<!-- entry: api -->
