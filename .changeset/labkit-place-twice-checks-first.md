---
'@weasel-js/labkit': patch
---

Two palette placements in one handler check the second against the state the first produced, so `onDragOver` can refuse a spot the first just filled.

<!-- entry: fix -->
