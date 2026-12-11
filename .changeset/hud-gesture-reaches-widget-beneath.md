---
'@weasel-js/hud': minor
---

A gesture a HUD widget does not claim goes to the topmost widget beneath it that does, and to the scene only when none does, so a wheel-only widget over a button no longer keeps the button from its press or its focus.

`HudHitPayload` gains `claimants`, the widget each gesture goes to; `widget` is still the topmost widget hit, which hover and the cursor follow.

<!-- entry: fix api -->
