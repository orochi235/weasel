---
"@weasel-js/scale": major
---

A time scale answers the calendar unit its ticks step in: `tickUnit(count?)` gives `'day'` for weekly ticks, `'month'` for quarterly, and so on. `tickUnit` is a required member of the `TimeScale` interface, so an object built by hand to satisfy `TimeScale` must now provide it; one from `timeScale()` already does.

```ts
timeScale({ domain, range }).tickUnit(5); // 'month'
```

<!-- entry: breaking api -->
