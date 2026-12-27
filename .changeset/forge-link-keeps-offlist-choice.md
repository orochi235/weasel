---
'@weasel-js/forge': patch
---

A story link carries a value the story gave a choice arg that its control does not list, such as `updateArgs({ size: 'auto' })`. Such a value is written as `~` and JSON (`?size=~"auto"`), and a bare one is still ignored.

<!-- entry: fix -->
