---
'@weasel-js/storage': patch
---

`urlHashAdapter` keeps its records when the fragment changes to an ordinary anchor.

Subscribers hear no deletes, and the next write puts the records back beside its own.

<!-- entry: fix -->
