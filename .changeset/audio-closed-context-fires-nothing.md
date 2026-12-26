---
'@weasel-js/audio': major
---

An engine whose context is closed fires no scheduled callback or voice booked before the close, even before the context's `statechange` event arrives; each waiting voice reports `onDrop('stopped')` once.

<!-- entry: fix -->
