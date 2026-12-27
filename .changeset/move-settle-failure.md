---
'@weasel-js/core': patch
'@weasel-js/editing': patch
---

A move settles every reflow glide it started when one of them fails to settle

The one that fails is stopped, so it shows where the document has it, and the error is still thrown.

<!-- entry: fix -->
