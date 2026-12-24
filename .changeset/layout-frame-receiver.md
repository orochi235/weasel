---
"@weasel-js/core": patch
---

A scene's `layoutFrame` has its `bounds` and `remap` called on the object passed in, so a class instance's hooks can read its own fields.

<!-- entry: fix -->
