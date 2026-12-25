---
'@weasel-js/animator': patch
---

A trim override registry subscriber can release or repaint from a bare commit, `clear` or `clearAll`'s notification: the commit no longer throws, and what it paints is kept.

<!-- entry: fix -->
