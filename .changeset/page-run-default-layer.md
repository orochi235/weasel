---
'@weasel-js/core': patch
---

Making a scene paged no longer fails on content in a locked bottom layer

The page run goes on the lowest layer a root is on, and an insert onto a page whose layer is locked lands on the next unlocked, shown layer up.

<!-- entry: fix behavior -->
