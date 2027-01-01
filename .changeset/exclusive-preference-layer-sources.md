---
"@weasel-js/prefs": patch
---

Preference layer types require either storage options or fixed-value options.

Remove `values`, `locks`, and `version` from sources with `storage`. Fixed sources use `values` and omit `storage`, `prefix`, and `readOnly`.

<!-- entry: rank=4 breaking fix -->
