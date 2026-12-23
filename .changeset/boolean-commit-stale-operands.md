---
'@weasel-js/editing': major
---

`commitBooleanPieces` changes nothing and answers `{ kind: 'noop', reason: 'operands-changed' }` when a source was moved, reshaped, repainted, or deleted after its operands were resolved.

`BooleanOperands` carries the `options` it was resolved with, and the commit's result type includes the new `noop`, and a `failed` result when a source's outline can no longer be built. Code that switched on the result handles both:

```ts
const result = commitBooleanPieces(adapter, operands, pieces, 'Cut');
if (result.kind === 'noop') reresolve(); // operands-changed
```

<!-- entry: breaking fix -->
