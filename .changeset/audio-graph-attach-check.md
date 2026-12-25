---
"@weasel-js/audio": patch
---

An `AudioGraph` refuses a def built on another context, or whose nodes cannot be wired, before changing anything.

`check`, `apply`, `add` and `replace` all refuse it.

A replace that fails leaves the old def playing and connected, and an add that fails leaves nothing wired.

<!-- entry: fix -->
