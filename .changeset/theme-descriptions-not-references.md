---
'@weasel-js/theme': patch
---

`axisDependencies` no longer reads a `var(--wzl-…)` or `{name}` written inside a description as a reference, so such a token is not emitted in every axis block of the token it names.

<!-- entry: fix -->
