---
'@weasel-js/core': patch
---

A page no longer sends a worker an image copy that finished after the worker was released, and closes that copy instead of leaking it.

<!-- entry: fix -->
