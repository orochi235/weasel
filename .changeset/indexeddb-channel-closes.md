---
'@weasel-js/storage': patch
---

An IndexedDB adapter closes its `BroadcastChannel` when its last subscriber stops, and a write made with no subscriber closes the channel it announces on, so an adapter nothing listens to holds no channel open.

<!-- entry: fix -->
