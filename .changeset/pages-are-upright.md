---
'@weasel-js/core': major
---

Pages are upright: the scene refuses a rotation, skew or scale on a page or the page run, and a save holding one loads upright with a warning

`setPose`, `add`, `setPage` and `setPageRun` throw a `TypeError` for page structure whose pose carries a nonzero `rotation` or a non-identity `transform`, and leave the scene as it was. Content on a page turns as before. To show a page turned, turn the view, not the page.

<!-- entry: breaking fix data -->
