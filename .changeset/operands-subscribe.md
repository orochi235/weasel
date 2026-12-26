---
'@weasel-js/core': minor
---

`OperandsDep` takes an optional `subscribe`, which `createOperandList` answers, so `useStandardDeps` tells chrome when a list is set between renders

A toolbar showing whether an action is enabled no longer stays stale after `list.set(…)` with nothing else rendering. A provider without `subscribe` is still read again at each render, as before.

<!-- entry: api fix -->
