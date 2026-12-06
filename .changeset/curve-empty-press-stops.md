---
'@weasel-js/ui': patch
---

A press in a curve editor's empty space that adds a point no longer reaches a `pointerdown` handler around the editor, as a press on a point already did not.

<!-- entry: fix -->
