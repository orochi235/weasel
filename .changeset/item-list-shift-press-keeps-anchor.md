---
"@weasel-js/ui": patch
---

A Shift-click or Shift+Space in a multi-select `ItemList` ranges from the anchor it already has, so a following Shift+Arrow shrinks or grows the range from the same end.

A plain click, a toggle click, and a plain arrow move still re-anchor, and a Shift-click with no anchor yet anchors on its row.

<!-- entry: fix -->
