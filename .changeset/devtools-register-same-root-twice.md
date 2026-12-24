---
'@weasel-js/devtools': patch
---

Registering the same root with the devtools hook twice lists it once, and only the latest registration's removal takes it out.

<!-- entry: fix -->
