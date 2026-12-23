---
"@weasel-js/editing": patch
---

A fill or stroke edit still open when its targets change previews and commits against the scene as it stands. A target replaced under the same id is left alone, and nothing is written while a target is locked.

<!-- entry: fix -->
