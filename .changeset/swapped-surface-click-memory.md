---
'@weasel-js/routing': patch
---

A surface element swapped in under the same ref starts with no pending click, so one click on it is never read as the second of a double click begun on the old element.

<!-- entry: fix -->
