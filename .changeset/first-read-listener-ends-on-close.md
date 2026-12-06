---
'@weasel-js/storage': patch
---

A record cache closed or stopped while its first read waits on a slow `list` stops hearing other writers at once.

<!-- entry: fix -->
