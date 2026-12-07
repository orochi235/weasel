---
'@weasel-js/routing': patch
---

The dispatcher's memory of which unregistered action ids it has warned about is bounded, so a host that mints action ids per document no longer grows it without end.

<!-- entry: fix -->
