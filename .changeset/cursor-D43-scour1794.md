---
'@weasel-js/cursor': patch
---

Cursor fallbacks take CSS math whose units cancel along the way, such as `calc(1px * 2px / 1px / 1px)` for a hotspot.

<!-- entry: fix -->
