---
'@weasel-js/routing': patch
---

The route-conflict check reads a tool's binding of a gated action under that action's `eligible` rule, as dispatch does.

Two such bindings whose rules no mode lets hold together are no longer reported, and one ties only with other gated bindings of its tier.

<!-- entry: fix -->
