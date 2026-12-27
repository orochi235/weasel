---
"@weasel-js/svg": patch
---

A CSS transform or animation timing in an imported SVG is read where `calc()` or another math function computes it. A function CSS does not take there drops its declaration, so the one before it stands.

<!-- entry: fix visual -->
