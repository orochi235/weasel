---
'@weasel-js/animator': patch
---

A nested timeline seeked back from inside its window to before it lets go of what its tracks moved without committing it, as a track before its first key does; only leaving past the window's end keeps it.

<!-- entry: fix -->
