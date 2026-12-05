---
'@weasel-js/svg': patch
---

A rectangle with corners that cut nothing reopens with its corners still editable, rather than as a plain rect. A `corners` entry naming no anchor of its path, or with no index, leaves the path as drawn, rather than filling a list as long as the index says.

<!-- entry: fix -->
