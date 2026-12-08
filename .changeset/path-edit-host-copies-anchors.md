---
'@weasel-js/path-tools': patch
---

A path-edit host keeps a copy of the anchor selection `setSelectedAnchors` hands it, so changing the caller's `Set` afterward no longer changes the selection without telling subscribers.

<!-- entry: fix -->
