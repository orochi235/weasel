---
'@weasel-js/text-tools': patch
---

An in-place text edit now closes without writing when the host replaces the scene it opened on, rather than committing into the new scene's node with the same id.

<!-- entry: fix -->
