---
'@weasel-js/text-tools': patch
---

Replacing the scene during a text edit no longer removes an empty node of the same id from the new scene under `dropEmpty`; the scene the edit opened on loses its own.

<!-- entry: fix -->
