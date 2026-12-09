---
'@weasel-js/core': patch
---

A counting `generateId` mints a fresh id after a reload of more than a thousand nodes it numbered, instead of failing the insert.

<!-- entry: fix -->
