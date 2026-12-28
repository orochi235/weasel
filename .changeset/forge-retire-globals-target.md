---
"@weasel-js/forge": patch
---

A delayed globals setup cannot restore a retired stylesheet, and any cleanup it registers still runs.

<!-- entry: fix -->
