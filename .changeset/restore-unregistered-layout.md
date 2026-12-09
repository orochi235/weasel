---
'@weasel-js/core': patch
---

Undoing a removal from a saved and restored history brings a container back without a layout the registry did not hold, with a warning, rather than with a broken one that throws on the next layout pass.

<!-- entry: fix -->
