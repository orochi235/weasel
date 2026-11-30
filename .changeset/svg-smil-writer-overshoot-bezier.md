---
'@weasel-js/svg': patch
---

The SMIL writer writes a bezier easing that overshoots, such as `easeOutBack`, as sampled points, since SMIL refuses a `keySplines` value outside 0..1.

<!-- entry: fix data -->
