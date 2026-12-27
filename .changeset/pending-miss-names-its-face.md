---
"@weasel-js/font": patch
"@weasel-js/text": patch
---

Text waiting on a substitute font no longer warns that its family is unregistered

`resolveFontVariant` sets `awaiting` on every pending miss, and names the face that will serve the text: a request for
Inter 450 that Inter's 400 atlas will draw awaits Inter 400.

<!-- entry: fix -->
