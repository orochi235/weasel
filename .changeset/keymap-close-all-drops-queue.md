---
"@weasel-js/routing": patch
---

`KeymapStack.closeAll` called from a subscriber drops the closes still queued for that input.

<!-- entry: fix -->
