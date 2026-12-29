---
'@weasel-js/hud': major
---

HUD list rows reserve decoration space only when they draw a swatch.

Remove `leadingWidth` and `trailingWidth` from `HudListRow` object literals. Rows that draw a swatch continue to size it automatically.

<!-- entry: breaking fix -->
