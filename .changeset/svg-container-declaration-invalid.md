---
'@weasel-js/svg': patch
---

`parseSvg` drops a `container`, `container-name`, or `container-type` declaration that is not valid CSS, such as one with a second slash.

<!-- entry: fix -->
