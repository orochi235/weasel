---
"@weasel-js/ui": patch
---

A Shift-click or Shift+Space in a multi-select `ItemList` keeps the range's anchor, so a later Shift+Arrow swings from the same end.

A plain click, a toggle click, and a plain arrow move still re-anchor, and a Shift-click with no anchor yet anchors on its row.

<!-- entry: fix -->
