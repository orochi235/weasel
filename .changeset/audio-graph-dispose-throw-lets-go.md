---
'@weasel-js/audio': patch
---

A graph from `engine.graph()` whose node's dispose hook throws is still let go by the engine, so `engine.dispose()` does not tear it down a second time.

<!-- entry: fix -->
