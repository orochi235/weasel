---
'@weasel-js/devtools': patch
---

The devtools serializer's `chars` limit covers object keys, class and function names, symbol descriptions, and bigint digits. Keys that read the same once cut are numbered, so no entry is lost.

<!-- entry: fix -->
