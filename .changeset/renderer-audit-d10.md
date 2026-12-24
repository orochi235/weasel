---
"@weasel-js/renderer": major
---

Image read collection requires a synchronous callback.

Await image loads before calling `imageReadsDuring`, then perform the reads inside its synchronous callback.

<!-- entry: rank=10 fix breaking -->
