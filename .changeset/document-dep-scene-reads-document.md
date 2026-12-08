---
"@weasel-js/core": patch
---

A dependency from `documentDepOf` hands on its scene as `documentOf(scene)`, so a pose resolved through `dep.scene` reads the document, as one from `derivedDepOf(documentOf(scene), …)` does.

<!-- entry: fix -->
