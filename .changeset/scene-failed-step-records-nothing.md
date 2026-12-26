---
"@weasel-js/core": major
---

A replay, undo, or history apply that fails no longer records an undo entry when a registered op's handler writes through scene methods while it is taken back.

<!-- entry: fix -->
