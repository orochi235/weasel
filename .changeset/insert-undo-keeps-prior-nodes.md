---
'@weasel-js/core': patch
---

Undoing an insert op, or rolling one back, removes only the nodes it inserted, and an insert that finds every node already present records no change.

A node already there that names the inserted one, or that a cascaded insert skipped, stays.

<!-- entry: fix data -->
