---
'@weasel-js/storage': patch
'@weasel-js/registry': patch
---

A Node process whose storage could not be read ends by itself, unless a write or `whenRead` waits on the read.

`after` takes whether its timer keeps the process alive.

<!-- entry: fix -->
