---
'@weasel-js/editing': patch
---

A range click after the selection is replaced from outside, such as `selection.set([a, b])`, ranges from the new selection's last item rather than the item clicked before it.

<!-- entry: fix -->
