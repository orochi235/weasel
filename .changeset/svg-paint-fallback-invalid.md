---
'@weasel-js/svg': patch
---

SVG import drops a paint reference whose fallback is not a color or `none`, such as `url(#g) bogus`, so a lower-ranked paint stands.

<!-- entry: fix -->
