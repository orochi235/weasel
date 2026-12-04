---
'@weasel-js/audio': patch
---

An audio graph releases every removed node whose edges have faded out, and wakes `settled()`, even when one node's `dispose` throws; the first error is rethrown after.

<!-- entry: fix -->
