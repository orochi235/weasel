---
'@weasel-js/prefs': patch
---

The key the schema editor makes from a name keeps an accented letter as its base letter: "Café mode" gives `cafeMode`, not `cafMode`.

<!-- entry: fix -->
