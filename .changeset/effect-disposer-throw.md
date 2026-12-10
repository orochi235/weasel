---
'@weasel-js/diagram': patch
---

An effect run whose value kind's `dispose` throws still disposes every other value and resolves with its results; the throw is reported as an uncaught error.

<!-- entry: fix -->
