---
'@weasel-js/core': patch
'@weasel-js/history': patch
---

After `restoreHistory`, a scene avoids minting an id the restored history named for exactly as long as an undo, a redo, or a kept branch can bring that node back.

<!-- entry: fix -->
