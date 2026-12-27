---
"@weasel-js/renderer": patch
"@weasel-js/core": patch
---

`createTilePattern` throws a `TypeError` for an async `draw`, whose tile came out blank or partly drawn; await what it draws before the call.

<!-- entry: fix -->
