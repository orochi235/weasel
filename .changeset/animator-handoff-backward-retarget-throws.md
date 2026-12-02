---
'@weasel-js/animator': patch
---

A compositor spring taken back while playing backward throws on `setTarget` and `setVelocity`. Until it reaches its start they throw rather than doing nothing.

<!-- entry: fix behavior -->
