---
'@weasel-js/symmetry': minor
---

A symmetry controller can stop drawing new shapes into its active group while that group's guide and handles stay on screen.

`setDrawsInto(false)` sends new shapes where the canvas would put them with no symmetry; `drawsInto()` reads it, and it starts on. `setActive` still picks the group whose guide shows.

<!-- entry: api new -->
