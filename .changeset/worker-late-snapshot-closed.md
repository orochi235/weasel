---
'@weasel-js/core': patch
---

A render worker's snapshot that arrives after its request timed out, or after the worker stopped, has its bitmap closed rather than left holding memory.

<!-- entry: fix -->
