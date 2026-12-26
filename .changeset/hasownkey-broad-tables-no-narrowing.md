---
'@weasel-js/registry': major
---

`hasOwnKey` no longer narrows the probe on a table keyed by a broad type, `NaN` or an infinity, so a missed number keeps its type

On a `Record<string, V>`, or a table such as `{ Infinity: 'Unlimited' }`, it now answers a plain `boolean`.  `NarrowsBy<K>` says whether a table keyed by `K` narrows. Tables of literal keys narrow both branches as before. Code that relied on the narrowing there checks the probe's type itself:

```ts
if (hasOwnKey(LABELS, key) && typeof key === 'string') …
```

<!-- entry: breaking fix api -->
