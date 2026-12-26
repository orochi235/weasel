---
"@weasel-js/font": patch
---

Looking up a named instance decodes each shared name once, so a font whose instances share long names no longer fails as damaged.

<!-- entry: fix -->
