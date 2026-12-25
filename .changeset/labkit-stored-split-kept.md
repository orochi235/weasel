---
'@weasel-js/labkit': patch
---

A stored config value split by a selector loads as that split: an object's split is no longer filled with the object's default fields, and a number's or enum's split keeps its per-option values, each read as the leaf reads one.

<!-- entry: fix -->
