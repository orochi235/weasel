---
'@weasel-js/svg': patch
---

SVG import leaves a `<clipPath>` shape with `display: none`, or hidden by an inherited `visibility`, out of the clip, as SVG does.

<!-- entry: fix visual -->
