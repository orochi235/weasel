---
"@weasel-js/labkit": patch
---

`<Lab>`, `<LabShell>` and `<LabRoot>` draw the kit's icons where the app mounts no icon registry of its own

An app that mounts one with `<IconRegistryProvider>` keeps it, and one that mounted `kitIcons` only for its labs can drop the provider.

<!-- entry: rank=5 behavior fix -->
