---
'@weasel-js/editing': patch
---

A subscriber to active paints (`useActivePaints` among them) hears a swap or reset once, with both paints already set, rather than once between the fill and the stroke.

<!-- entry: fix -->
