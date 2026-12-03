---
'@weasel-js/ui': patch
---

Dragging a chip in a TokenField measures the chips once per pointer move instead of once per chip, so a long list of tokens no longer stalls the drag.

<!-- entry: fix -->
