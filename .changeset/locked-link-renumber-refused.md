---
'@weasel-js/path-tools': patch
---

A path edit that would renumber or delete a locked constraint link is refused

Inserting or deleting an anchor on a linked path is disabled when the link, or the layer it is on, is locked and would
have to change to keep naming the same anchors. Unlock the link to make the edit; edits that leave its numbering alone go
through.

<!-- entry: fix behavior -->
