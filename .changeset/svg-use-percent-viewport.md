---
'@weasel-js/svg': patch
---

`parseSvg` resolves a percentage length in a `<use>`'s target against the viewport the `<use>` sits in, not the one the target is defined in.

<!-- entry: fix visual -->
