---
'@weasel-js/diagram-formats': patch
---

A Mermaid sequence region or box filled `transparent` keeps that fill through export and import, and one with no fill still reads back with none.

A region with no fill is now written `rect rgba(0, 0, 0, 0)`, and a box filled transparent `box rgba(0, 0, 0, 0)`; `rect transparent` reads as a transparent fill, while `box transparent` still means no color.

<!-- entry: fix data -->
