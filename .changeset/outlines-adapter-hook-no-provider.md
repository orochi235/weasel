---
'@weasel-js/path-tools': patch
---

`useCreateOutlinesAdapter` does nothing outside a `<DepRegistryProvider>`, as its documentation says, rather than throwing.

<!-- entry: fix -->
