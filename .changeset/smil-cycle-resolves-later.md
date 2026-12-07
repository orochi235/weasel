---
'@weasel-js/svg': patch
---

`parseSvg` places a SMIL animation timed through a chain that comes back to another, such as `begin="a.begin+1s"` beside `a`'s `begin="b.begin;1s"`, once that other has a time.

<!-- entry: fix -->
