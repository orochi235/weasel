---
"@weasel-js/diagram": minor
---

A live force run keeps a pinned node where the document has it once a drag of it ends, and never moves it.

`LiveLayoutCtx` gains an optional `documentPose(id)`, the world pose the document holds for a participant now; a producer without it falls back to the graph's bounds.

<!-- entry: fix api -->
