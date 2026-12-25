---
'@weasel-js/ui': patch
---

A map editor keeps a stored entry when another row's key is typed through it, and stores that row once its key is its own

The row being typed is held back from the record while its key repeats a stored one, wherever it sits, as it already was while empty or starting with `$`.

<!-- entry: fix -->
