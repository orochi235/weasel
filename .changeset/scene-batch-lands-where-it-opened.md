---
"@weasel-js/core": patch
---

A `scene.batch` records its entry on the journal edits went to when it opened, even when the active-journal accessor changes before it returns.

<!-- entry: fix -->
