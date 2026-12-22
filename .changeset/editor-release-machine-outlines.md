---
'@weasel-js/editor': patch
'@weasel-js/font': minor
---

Each editor releases its machine font outlines when it closes or turns them off.

`holdMachineFontOutlines` gives other consumers the same lifetime control through a release handle.

<!-- entry: fix api -->
