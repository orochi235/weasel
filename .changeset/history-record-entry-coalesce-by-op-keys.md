---
"@weasel-js/history": minor
---

`recordEntry` takes `coalesceByOpKeys`, which folds already-applied ops into the top entry by the rule an `applyOps` push follows: the same op keys, inside the coalesce window.

```ts
history.recordEntry(ranOps, 'Recolor', { coalesceByOpKeys: true });
```

<!-- entry: new api -->
