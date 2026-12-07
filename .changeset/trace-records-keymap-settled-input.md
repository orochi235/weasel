---
'@weasel-js/routing': patch
---

A dispatch trace now records an input an open keymap settles without running any binding, such as Escape closing it, as `explain` already predicts it.

<!-- entry: fix -->
