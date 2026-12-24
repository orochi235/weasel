---
"@weasel-js/path-tools": patch
---

Create Outlines and Outline Stroke keep a replaced node's children and what derives from it, and leave a node whole where they cannot.

A custom `CreateOutlinesAdapter` gets this by answering the new optional `getScene`; the result's `noop` can now give `held` as its reason.

<!-- entry: fix -->
