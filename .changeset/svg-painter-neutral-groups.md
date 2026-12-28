---
'@weasel-js/svg': patch
---

An SVG export writes a painter's group with an identity color matrix, or a blend that amounts to source-over, as the plain group the canvas draws.

A `strict` export no longer rejects either as unsupported.

<!-- entry: fix visual -->
