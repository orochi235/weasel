---
"@weasel-js/hud": patch
---

A detached HUD has nothing focused, even when a listener answers the blur by focusing another widget.

`hud.unbind()` does the blur, so a HUD bound with `hud.bind` loses focus with its host too. While it blurs, `hud.focus` answers `false` and `hud.moveFocus` answers `null`.

<!-- entry: fix behavior -->
