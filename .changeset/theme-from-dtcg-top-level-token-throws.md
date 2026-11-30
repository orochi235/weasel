---
'@weasel-js/theme': patch
---

`fromDtcg` throws, naming the entry, on a token placed at the top level of a document or its modes rather than under a type group, instead of loading a theme without it.

<!-- entry: fix -->
