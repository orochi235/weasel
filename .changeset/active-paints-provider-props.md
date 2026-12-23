---
'@weasel-js/editing': patch
---

`ActivePaintsProvider` keeps its active paints, focus, and the paint the none toggle saved across rerenders with new inline `defaults` or initial props, and writes its starting paints into a shared `values` only once it commits.

The initial props are read once, on mount; a changed `defaults` takes effect at the next reset or toggle. `createActivePaints` takes `seed: false` to leave that write to the new `seed()` method, and a function for `defaults` to read them live.

<!-- entry: fix api -->
