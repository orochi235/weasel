---
'@weasel-js/devtools': patch
---

The Dispatch tab's Clear drops exactly the records the canvas held when it was pressed: input recorded after it stays, even when a read in flight brings it back, and input recorded before it never returns.

<!-- entry: fix -->
