---
"@weasel-js/font": patch
---

Removing a font outline registration, or one failing to load, takes its private face out of `document.fonts` at once.

<!-- entry: fix -->
