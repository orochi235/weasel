---
'@weasel-js/core': patch
---

`useNotices` does nothing outside a `<DepRegistryProvider>`, as documented, instead of throwing.

<!-- entry: fix -->
