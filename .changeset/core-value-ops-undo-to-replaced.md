---
'@weasel-js/core': patch
---

Undoing a value op such as `setPose` through your own adapter restores a value that overtook the op's `from`.

<!-- entry: fix -->
