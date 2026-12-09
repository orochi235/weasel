---
'@weasel-js/ui': patch
---

A paint swatch in a bar forgets the previous selection's gradient when the selection changes, as a paint in a row already did, so switching a new node to a gradient no longer recalls another node's stops.

<!-- entry: fix -->
