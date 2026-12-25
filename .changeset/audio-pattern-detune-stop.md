---
"@weasel-js/audio": patch
---

A pattern player stopped from inside its `detune` function books nothing more of that step and reports no `onStep` for it.

<!-- entry: fix -->
