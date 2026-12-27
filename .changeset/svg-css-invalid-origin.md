---
'@weasel-js/svg': patch
---

`parseSvg` drops a CSS `transform-origin` or `transform-box` that CSS rejects, such as `transform-origin: 20 20`, so the one under it stands.

<!-- entry: fix visual -->
