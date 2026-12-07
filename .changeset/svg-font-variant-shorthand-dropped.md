---
'@weasel-js/svg': patch
---

`parseSvg` drops a `font-variant` shorthand CSS rejects, such as `small-caps normal`, so a lower-ranked `small-caps` still applies.

<!-- entry: fix -->
