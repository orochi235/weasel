---
'@weasel-js/ui': patch
---

`inferTokenType` reads a shadow as the browser's `CSS.supports('box-shadow')` does, so a `calc()` length counts and a negative blur does not

<!-- entry: fix -->
