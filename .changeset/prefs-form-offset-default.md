---
'@weasel-js/prefs': patch
---

A values source's `update` hands a leaf holding nothing the default it shows, so `+=2` typed into a form's number field showing its default of 10 writes 12 rather than leaving it unset.

<!-- entry: fix -->
