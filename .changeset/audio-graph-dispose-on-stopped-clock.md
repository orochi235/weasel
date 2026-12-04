---
'@weasel-js/audio': patch
---

`AudioGraph.dispose` now finishes tearing the graph down when the context suspends or is interrupted during its fade, instead of waiting for the context to run again.

<!-- entry: fix -->
