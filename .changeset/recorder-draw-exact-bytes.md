---
"@weasel-js/renderer": patch
---

The vertex upload tracker takes a draw's stride only for uploads that draw reads, not for stride padding or skipped vertices.

<!-- entry: fix -->
