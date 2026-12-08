---
'@weasel-js/hud': patch
---

HUD text measurement gives a character its face lacks the width of the fallback glyph drawn for it, and an emoji sequence the width of its one color glyph, so a label that measures as fitting no longer overflows.

<!-- entry: fix visual -->
