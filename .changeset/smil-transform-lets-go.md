---
'@weasel-js/svg': patch
---

An `<animateTransform>` without `fill="freeze"` lets go at its end, so the element returns to its own transform rather than holding the animation's last value.

<!-- entry: fix visual -->
