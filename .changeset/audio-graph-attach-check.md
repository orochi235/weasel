---
"@weasel-js/audio": patch
---

`AudioGraph.check`, `apply`, `add` and `replace` refuse a def built on another context, or whose nodes cannot be wired, before changing anything.

A replace that fails leaves the old def playing and connected, and an add that fails leaves nothing wired.

<!-- entry: fix -->
