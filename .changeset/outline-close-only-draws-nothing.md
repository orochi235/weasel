---
"@weasel-js/diagram": patch
---

`outlineFromD` and an authored mark refuse path data that only moves and closes, such as `M0 0Z`, as drawing nothing.

<!-- entry: fix -->
