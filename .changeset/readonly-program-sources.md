---
"@weasel-js/renderer": major
---

Registered shader source snapshots have read-only stage and language fields.

Pass a mutable source object to registration as before. To update a registered shader, register a new source with `replace: true`.

<!-- entry: rank=10 fix breaking -->
