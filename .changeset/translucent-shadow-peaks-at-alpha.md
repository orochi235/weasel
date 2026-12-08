---
'@weasel-js/renderer': patch
'@weasel-js/text-tools': patch
---

A blurred drop shadow in a translucent color peaks at that color's alpha, as an unblurred one does, rather than overlapping darker.

`dropShadowLayers` takes the shadow color's alpha as an optional fourth argument, default 1, and returns layer opacities that stack to it; `dropShadowCommand` and text frames pass theirs.

<!-- entry: fix visual api -->
