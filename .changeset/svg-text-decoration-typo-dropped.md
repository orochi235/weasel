---
'@weasel-js/svg': patch
---

`parseSvg` drops a `text-decoration` declaration with a word CSS does not have, so a lower-ranked one, such as an `underline` attribute, still applies.

<!-- entry: fix -->
