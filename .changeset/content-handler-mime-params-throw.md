---
'@weasel-js/core': patch
---

Registering a content handler whose `match` or `types` names a MIME with parameters throws, rather than silently missing every dropped or picked file

Items are matched on their bare type, so a pattern like `'text/csv;charset=utf-8'` could never require its parameters. Name the bare type, and check parameters in a predicate `match`.

<!-- entry: fix behavior -->
