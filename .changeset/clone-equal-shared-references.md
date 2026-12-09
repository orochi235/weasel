---
'@weasel-js/storage': patch
---

`cloneEqual` tells two references to one object apart from two equal objects, as a structured clone does, so a record cache hears a foreign write that only splits a shared reference.

<!-- entry: fix -->
