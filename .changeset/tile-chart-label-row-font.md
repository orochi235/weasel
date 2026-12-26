---
"@weasel-js/ui": patch
---

`TileShelf` group labels and `TileStacks` column numbers keep below the tiles when a theme enlarges their font, their row growing with the font size.

At the default 10px font the shelf is drawn as before; the stack chart's column numbers sit one unit higher, on the same baseline as the shelf's labels.

<!-- entry: fix visual -->
