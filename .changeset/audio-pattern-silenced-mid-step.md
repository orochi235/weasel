---
'@weasel-js/audio': patch
---

A pattern player whose engine is disposed, or whose context is closed, from its own `beforeStep`, `detune` or `onStep` books nothing more of that step, reports no further step and schedules no next one.

<!-- entry: fix -->
