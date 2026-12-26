---
'@weasel-js/core': major
---

A scene whose node data refers back to itself saves, loads, and reaches a render worker, where loading it threw and left the worker's scene blank. A snapshot copy keeps the data's shape: a value reached twice is copied once.

<!-- entry: fix -->
