---
"@weasel-js/renderer": patch
---

A WebGL context restore that fails partway frees what it had allocated, and the next restore starts clean.

<!-- entry: fix -->
