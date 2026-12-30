---
"@weasel-js/core": minor
"@weasel-js/editing": patch
"@weasel-js/kernel3d": patch
---

Adjusting the last insert keeps its landing fixed after a camera move.

Custom insert deps can use `InsertEnds.replayLanding` to record their original coordinate conversion and reuse it during replay.

<!-- entry: fix api -->
