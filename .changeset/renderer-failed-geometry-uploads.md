---
"@weasel-js/renderer": patch
---

Failed renderer geometry uploads release their partial buffers and text spans so the draw can be retried.

<!-- entry: fix -->
