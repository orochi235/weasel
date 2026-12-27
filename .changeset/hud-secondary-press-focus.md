---
"@weasel-js/hud": patch
---

A secondary or middle press leaves the HUD's keyboard focus where it is.

Only a primary press focuses the widget under it, or blurs the focused one when it lands elsewhere. A context menu the press opens still takes focus while it is open, and gives it back.

<!-- entry: fix behavior -->
