---
'@weasel-js/theme': patch
---

A token written as `var(--wzl-name, fallback)` or `var( --wzl-name)` is redeclared under a theme that changes the token it reads, so that theme shows its own value there.

<!-- entry: fix -->
