---
'@weasel-js/path-tools': patch
---

Adding or deleting a path constraint moves the nodes constraint links tie to that path along with it, in the same undo step, as an anchor drag does; when the links cannot hold, the path stays put and the new list is stored with its conflict shown.

<!-- entry: fix -->
