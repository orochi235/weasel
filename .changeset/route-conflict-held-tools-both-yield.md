---
'@weasel-js/routing': patch
---

The route-conflict check reports two held tools competing for one binding unless both bindings set `yields`, since either tool can be the one held last and win.

<!-- entry: fix -->
