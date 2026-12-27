---
'@weasel-js/svg': patch
---

`parseSvg` drops a CSS `transform`, geometry property, or `d` that CSS rejects, such as `x: 30`, so what lies under it stands.

This holds in a rule and in a keyframe, and a dropped one is reported in `warnings`. The attributes of the same names keep SVG's syntax, with its bare numbers and commas.

<!-- entry: fix visual -->
