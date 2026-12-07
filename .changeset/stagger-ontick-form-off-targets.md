---
'@weasel-js/animator': patch
---

The stagger builder's `onTick` form no longer type-checks over items that are targets. Those items are moved by their animations, so the options take the items' value type.

<!-- entry: fix -->
