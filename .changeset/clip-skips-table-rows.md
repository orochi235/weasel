---
'@weasel-js/labkit': patch
---

A surface tile inside a table no longer has its visible rect cut by `overflow` or paint containment set on a table row or row group, which browsers do not clip by.

<!-- entry: fix -->
