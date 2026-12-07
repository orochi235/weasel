---
'@weasel-js/svg': patch
---

`parseSvg` reads a bounding-box gradient coordinate with trailing junk, such as `50oops`, as its default.

<!-- entry: fix visual -->
