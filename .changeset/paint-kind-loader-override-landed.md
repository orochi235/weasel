---
'@weasel-js/renderer': patch
---

Declaring a second paint-kind loader for a kind the first already loaded removes the first one's kind and calls the new loader on the next lookup.

<!-- entry: fix -->
