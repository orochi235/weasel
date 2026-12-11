---
'@weasel-js/d3': patch
---

A d3 transition writes its nodes' starting poses as one undo entry, so a scene subscriber that replaces one of them no longer has an old pose written into the replacement.

<!-- entry: fix -->
