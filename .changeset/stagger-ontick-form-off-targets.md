---
'@weasel-js/animator': patch
---

The stagger builder's `onTick` form of `.tween` and `.spring` no longer type-checks over items that are targets: those items are moved by their animations, so the options take the items' own value type.

<!-- entry: fix -->
