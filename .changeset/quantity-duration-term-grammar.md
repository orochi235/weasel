---
"@weasel-js/quantity": patch
---

Duration fields read every time unit spelling the same way: `1min 0.005s` reads as 60.005 seconds in `de-DE`, and `2d` reads as two days.

<!-- entry: fix -->
