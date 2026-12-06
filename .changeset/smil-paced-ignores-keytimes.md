---
'@weasel-js/svg': patch
---

`parseSvg` times a SMIL animation with `calcMode="paced"` by the distances between its values, ignoring any `keyTimes`, as SMIL does.

<!-- entry: fix -->
