---
'@weasel-js/editing': patch
---

A resize constraint's `ctx.origin` and `ctx.current` measure a lone node through its pose descriptor, as the resize does, so a descriptor that pads or reshapes a rect pose's bounds shows constraints the same box the handles move.

<!-- entry: fix -->
