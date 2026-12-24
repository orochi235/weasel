---
"@weasel-js/history": patch
---

Canceling a journal never makes a suspended journal inside it active, and tells listeners once they have all closed. When an op throws, the cancel puts back what it took and leaves every journal as it was.

<!-- entry: fix behavior -->
