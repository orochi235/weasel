---
"@weasel-js/diagram": patch
---

A sequence edit reported through a host `commit` callback is dropped when any part of that sequence is locked, as the built-in commit already drops it.

<!-- entry: fix -->
