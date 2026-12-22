---
"@weasel-js/labkit": major
---

Pixel lens sources require a capture method.

If a custom source declares `produces: 'pixels'`, implement `capture(request)` to return a capture or a reason it is unavailable.

<!-- entry: breaking -->
