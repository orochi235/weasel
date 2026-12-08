---
'@weasel-js/renderer': patch
---

A mesh whose re-upload with a new attribute fails keeps drawing from its previous upload, rather than from buffers already deleted.

<!-- entry: fix -->
