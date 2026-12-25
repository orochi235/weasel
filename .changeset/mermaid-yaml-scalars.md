---
'@weasel-js/diagram-formats': patch
---

Reading Mermaid drops a YAML comment after a front matter title or a `@{ … }` value, and decodes escaped quotes and doubled apostrophes in quoted ones.

<!-- entry: fix -->
