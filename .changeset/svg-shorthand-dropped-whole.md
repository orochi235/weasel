---
'@weasel-js/svg': patch
---

`parseSvg` drops a CSS shorthand with any part CSS rejects, such as `animation: slide -1s`, so the declaration before it stands.

<!-- entry: fix -->
