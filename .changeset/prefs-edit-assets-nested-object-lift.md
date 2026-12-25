---
'@weasel-js/prefs': patch
---

Setting or clearing a field inside a nested object attribute keeps the values a scalar there stood for, lifted by that field's own `fromScalar`

<!-- entry: fix -->
