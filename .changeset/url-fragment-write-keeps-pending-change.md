---
'@weasel-js/storage': patch
---

A URL fragment subscriber still hears a change someone else made to the fragment when a record is saved before that change's `hashchange` arrives.

<!-- entry: fix -->
