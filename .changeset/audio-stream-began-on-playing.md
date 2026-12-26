---
'@weasel-js/audio': patch
---

A stream stopped from its element's `playing` event reports `onDone`, and one whose element was swapped to a new source while its first `play()` was pending plays on instead of stopping

A reset that aborts a pending `play()` with nothing playing after it reports `onDrop('stopped')` rather than `'failed'`.

<!-- entry: fix -->
