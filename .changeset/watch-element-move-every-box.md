---
'@weasel-js/react': patch
---

`watchElementMove` reports any move or resize of more than half a pixel within about a second, whatever the box, and measures nothing while its document is hidden.

<!-- entry: fix -->
