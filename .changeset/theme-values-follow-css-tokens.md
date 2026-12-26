---
'@weasel-js/theme': patch
---

`applyTheme` keeps a token value CSS reads as one value.

That includes a closed comment, an unquoted `url(data:…)` holding a `;`, a `;` inside a balanced block, and a string continued over a CRLF line break.

<!-- entry: fix -->
