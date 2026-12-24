---
"@weasel-js/editor": patch
---

Local autosaves release their storage caches after each write and preserve the latest stored value if a write fails.

<!-- entry: rank=30 fix -->
