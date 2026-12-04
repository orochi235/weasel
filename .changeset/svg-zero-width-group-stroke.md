---
'@weasel-js/svg': patch
---

On export, a child inheriting a container's zero-width stroke now writes `stroke="none"` instead of being left to inherit, in SVG, a stroke from a group further up.

<!-- entry: fix -->
