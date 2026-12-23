---
"@weasel-js/registry": major
---

Codec loss coverage includes symbol fields and reports losses only for properties the item owns.

Code that reads `Loss.field` as a string can use `String(loss.field)` for display or narrow with `typeof loss.field`.

<!-- entry: rank=4 fix breaking -->
