---
'@weasel-js/labkit': patch
---

A row declared in a lab's `lab` or `view` menu keeps its own path when it shares a key with a built-in row, so `values` and `onChange` reach it under the path it was declared at.

<!-- entry: fix -->
