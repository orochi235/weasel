---
"@weasel-js/scale": minor
---

A time scale answers the calendar unit its ticks step in: `tickUnit(count?)` gives `'day'` for weekly ticks, `'month'` for quarterly, and so on.

```ts
timeScale({ domain, range }).tickUnit(5); // 'month'
```

<!-- entry: api -->
