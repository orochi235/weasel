---
'@weasel-js/ui': minor
---

Dragging a page tab past the closure of a closed curved strip keeps its drop mark at the end rather than jumping to the first tab.

A `ReorderLine`'s `pointer` is now handed `about`, where the drag's last reading put the pointer, so a closed line can unwrap each reading about the one before.

<!-- entry: fix api -->
