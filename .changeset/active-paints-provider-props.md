---
'@weasel-js/editing': minor
---

`ActivePaintsProvider` keeps its paints and the none toggle's saved paint across rerenders, and seeds shared `values` only on commit.

The initial props are read once, on mount; a changed `defaults` takes effect at the next reset or toggle. `createActivePaints` takes `seed: false` to leave that write to the new `seed()` method, and a function for `defaults` to read them live.

<!-- entry: fix api -->
