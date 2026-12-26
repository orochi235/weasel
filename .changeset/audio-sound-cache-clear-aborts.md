---
'@weasel-js/audio': patch
---

Clearing the sound cache, or disposing its engine, rejects every pending load and decode at once and aborts their fetches.

`load` now passes an `AbortSignal` to `fetchFn` as `fetchFn(url, { signal })`; a custom `fetchFn` that ignores it still has its result dropped.

<!-- entry: fix -->
