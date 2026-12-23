---
'@weasel-js/storage': patch
---

A closed record cache keeps only the names of the records it could not send, so `pending` still reports them and their values can be freed.

<!-- entry: fix -->
