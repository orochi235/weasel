---
"@weasel-js/hud": patch
---

HUD widgets stop drawing and claiming input after disposal, even if their owner still holds them on the HUD.

<!-- entry: fix visual -->
