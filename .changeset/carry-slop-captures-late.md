---
'@weasel-js/routing': patch
---

A carry with a `slop` captures the pointer only once it passes the slop, so a short press let go off its origin no longer clicks the origin

A release short of the slop on the origin still clicks it, as the browser would with no carry.

<!-- entry: fix behavior -->
