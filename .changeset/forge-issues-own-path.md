---
'@weasel-js/forge': patch
---

forge's issues endpoint answers only its own path, and passes a request whose path starts `//` on to the next middleware.

<!-- entry: fix -->
