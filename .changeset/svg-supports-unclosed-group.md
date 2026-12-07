---
'@weasel-js/svg': patch
---

An imported `@supports` or `@media` condition with a parenthesis left unclosed is false, so `@supports not ((fill: red)` no longer applies its rules.

<!-- entry: fix -->
