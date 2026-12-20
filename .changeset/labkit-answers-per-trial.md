---
'@weasel-js/labkit': minor
---

A control's `showIf`, `enableIf`, or `.auto` function is told which trial asks, and an instrument can say its answers moved.
Each function takes a second argument, `{ trialId }`, as does an instrument's `clock` function; a `validate` takes it third. An instrument whose functions read something it keeps per trial declares `answers`, and that trial's panel asks them again when it moves:

```ts
defineInstrument({
  config: f.schema({ label: f.string('x').showIf((_config, asker) => !busy.has(asker?.trialId ?? '')) }),
  answers: { subscribe: (trialId, listener) => busy.subscribe(trialId, listener), version: (trialId) => busy.has(trialId) },
  // …
});
```

<!-- entry: new api -->
