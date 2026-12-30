---
'@weasel-js/plot': major
---

Explicit packet insertions preserve the original packet when the inserted field is removed.

Pass the insertion index whose adjacent fields bound the new start. An explicit start past the following field’s start now throws.

<!-- entry: rank=40 breaking fix -->
