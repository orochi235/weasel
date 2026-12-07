---
'@weasel-js/svg': patch
---

`parseSvg` drops a `text-decoration` with a word CSS does not have, so a lower-ranked `underline` still applies.

<!-- entry: fix -->
