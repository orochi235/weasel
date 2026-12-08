---
'@weasel-js/quantity': patch
---

`nextChangeFor` and `displayKindOf` take a value with no display to the registered `decimal` kind, so a replacement decimal kind's `nextChange` is asked about a bare value it shows.

<!-- entry: fix -->
