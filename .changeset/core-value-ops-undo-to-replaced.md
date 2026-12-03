---
'@weasel-js/core': patch
---

Undoing a value op such as `setPose` through an adapter of your own restores what the node held when it applied, where another write had overtaken the op's `from`.

<!-- entry: fix -->
