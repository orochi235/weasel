---
'@weasel-js/routing': major
'@weasel-js/core': major
---

A `mode` or `capability` selector object takes `in` or `not`, not both, and a rule's conflict check agrees with its evaluation on one that has both

The type refuses an object with both keys; write the two tests as two selectors in an `all`. Untyped input (JSON, plain JS) that carries both is read as both tests ANDed, by the evaluator and the conflict check alike.

```ts
{ mode: { in: ['normal', 'draw'], not: 'draw' } }                    // before: type-checked, `in` was ignored
{ all: [{ mode: { in: ['normal', 'draw'] } }, { mode: { not: 'draw' } }] } // after
```

<!-- entry: breaking fix -->
