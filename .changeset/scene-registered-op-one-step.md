---
"@weasel-js/core": patch
---

A registered op whose `apply` writes the scene through its methods is one undo step, a relative one redoes once, and a throw partway through its `apply` takes back what it wrote.

<!-- entry: fix -->
