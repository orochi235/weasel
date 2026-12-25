---
"@weasel-js/editing": patch
---

The opacity scrub drops a node hidden, locked or removed mid-hold at once, never takes in one added mid-hold, and ends, clearing its readout, when its scene is replaced or nothing it holds paints.

<!-- entry: fix -->
