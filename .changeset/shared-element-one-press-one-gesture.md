---
'@weasel-js/routing': patch
---

When several dispatchers listen on one element, a press runs on the first that takes it, and the others leave it, so one click or drag no longer runs two actions.

<!-- entry: fix -->
