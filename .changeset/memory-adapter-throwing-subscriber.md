---
'@weasel-js/storage': patch
---

A memory adapter's subscriber that throws no longer keeps the subscribers after it from hearing a write; its error is reported on its own, as a throwing event listener's is.

<!-- entry: fix -->
