---
'@weasel-js/react': patch
---

A layout effect inside a `KitSettingsProvider` reads the provider's new value from `useKitSettings()` on the commit that changes it, rather than the previous one.

<!-- entry: fix -->
