---
'@weasel-js/diagram-formats': patch
---

Mermaid export keeps literal text such as `&frac12;` or `&sup1;` as written, so it no longer reads back as the character it names.

<!-- entry: fix data -->
