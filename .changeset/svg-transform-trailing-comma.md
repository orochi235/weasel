---
'@weasel-js/svg': patch
---

A `transform` list that starts or ends with a comma, such as `scale(2),`, is ignored on import with a warning, as a browser ignores it.

<!-- entry: fix data -->
