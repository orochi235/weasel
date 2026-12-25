---
'@weasel-js/audio': patch
---

The engine copies the `buses` array it is given, so sorting or clearing that array afterwards no longer changes the bus `engine.graph()` feeds by default.

<!-- entry: fix -->
