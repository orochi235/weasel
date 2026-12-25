---
"@weasel-js/audio": patch
---

`AudioGraph.replace` leaves the node as it was when the new def cannot be wired in, so its old def keeps playing and is disposed once when the node goes.

<!-- entry: fix -->
