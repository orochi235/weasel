---
'@weasel-js/theme': patch
---

`parseTokenValue` keeps a whole `{token}` reference as the alias string for every type, so a reference typed into a `fontFamily` token stays a reference.

<!-- entry: fix -->
