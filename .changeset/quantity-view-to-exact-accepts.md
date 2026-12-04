---
'@weasel-js/quantity': patch
---

`QuantityView.to` converts to the same offset unit exactly (`0.1degC` stays `0.1`), and a converted `unit` display whose `accepts` named its old unit accepts the new one too, so its own text reads back through `parse`.

<!-- entry: rank=-5 fix -->
