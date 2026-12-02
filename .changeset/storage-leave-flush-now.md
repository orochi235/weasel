---
'@weasel-js/storage': patch
---

A record cache sends its newest writes at once when the page hides, even while an earlier batch is still on its way.

<!-- entry: fix -->
