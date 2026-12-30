---
"@weasel-js/core": patch
---

Stored grid rules clear optional node data when they return `{ data: undefined }`. Omit `data` to keep it.

<!-- entry: rank=10 fix -->
