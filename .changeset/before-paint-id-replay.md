---
"@weasel-js/core": patch
---

Before-paint callbacks can read built IDs from the displayed frame. If edits are pending and that frame’s IDs still need to be built, the read returns null.

<!-- entry: fix -->
