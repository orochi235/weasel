---
'@weasel-js/icons': major
---

An icon registry refuses a table whose namespace no icon ref could qualify, such as `my pack`, even when it holds no glyphs yet.

`add` throws a `TypeError` for an empty, spaced, or colon-holding namespace before claiming it. Name the namespace without spaces or colons.

<!-- entry: fix breaking -->
