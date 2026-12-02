---
'@weasel-js/theme': patch
---

`generateTokens` returns a reference cycle or a reference to an undefined token as a problem, beside every other theme's problems, instead of throwing.

<!-- entry: fix -->
