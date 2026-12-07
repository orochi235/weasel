---
'@weasel-js/routing': patch
---

A trace ring made with a limit of zero no longer tells its subscribers about entries it threw away, and its `recording()` answers `false`.

<!-- entry: fix -->
