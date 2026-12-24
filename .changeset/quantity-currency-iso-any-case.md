---
"@weasel-js/quantity": patch
---

Currency fields read the ISO code in any case, so `usd 12.50` reads as 12.5.

<!-- entry: fix -->
