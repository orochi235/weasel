---
'@weasel-js/audio': major
---

A voice played right after a resume, before the context's `running` event arrives (straight after `await engine.unlock()`), plays instead of being dropped as `'stale'`.

<!-- entry: fix -->
