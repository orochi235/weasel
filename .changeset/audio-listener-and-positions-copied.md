---
'@weasel-js/audio': patch
---

The engine keeps the listener, its options and each voice's position as they were passed, so changing those objects afterwards moves nothing until the matching call is made again.

<!-- entry: fix -->
