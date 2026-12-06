---
'@weasel-js/storage': patch
---

Closing a record cache, or stopping its writing, cancels any read-back of a record still waiting to try again after storage failed it.

<!-- entry: fix -->
