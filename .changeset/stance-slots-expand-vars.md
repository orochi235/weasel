---
'@weasel-js/theme': patch
'@weasel-js/hud': patch
---

`resolveStanceSlots` substitutes a stance slot's `var()` references from the theme, so a HUD window draws a slot pinned to `var(--wzl-border-strong)` in the color its DOM twin shows.

<!-- entry: fix visual -->
