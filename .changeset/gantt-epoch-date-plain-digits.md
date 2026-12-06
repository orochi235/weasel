---
"@weasel-js/plot": patch
---

A gantt with a `dateFormat` of `x` or `X` writes an edited date in plain digits, so a very large or very small epoch date reads back after a drag or an edit.

<!-- entry: fix -->
