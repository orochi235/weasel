---
'@weasel-js/svg': patch
---

`parseSvg` with `keepHidden` keeps a `<use>` instance of a `display="none"` `<symbol>`, marked hidden, as it does one of a hidden group.

<!-- entry: fix -->
