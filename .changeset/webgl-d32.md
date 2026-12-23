---
"@weasel-js/renderer": patch
---

Texture sampling changes take effect when explicitly applied, even when callers reuse a mutable options object.

<!-- entry: fix -->
