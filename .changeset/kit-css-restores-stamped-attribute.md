---
'@weasel-js/prefs': patch
---

`<KitSettingsFromPrefs css>` gives a root attribute that was already set when it mounted, as one stamped at build time, back its earlier value when it unmounts, rather than removing it.

<!-- entry: fix -->
