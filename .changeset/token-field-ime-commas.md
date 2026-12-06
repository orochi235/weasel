---
'@weasel-js/ui': patch
---

`TokenField` ends a token at a comma an input method types only once the composition is committed, so a canceled or replaced preedit adds nothing.

<!-- entry: fix -->
