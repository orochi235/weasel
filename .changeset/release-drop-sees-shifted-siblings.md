---
'@weasel-js/editing': patch
---

Several children let go outside a layout land in separate slots when its `releaseDrop` shifts siblings to make room: each call is handed the siblings where the calls before it left them.

<!-- entry: fix -->
