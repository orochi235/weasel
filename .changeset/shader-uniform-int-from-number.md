---
"@weasel-js/renderer": major
---

A shader command's plain number or number array reaches an `int` or `uint` uniform on both backends, and a value of the wrong type throws in development and is skipped in production.

<!-- entry: fix -->
