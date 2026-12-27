---
'@weasel-js/forge': patch
---

The story list keeps a story's name, isolation, viewport, and tags when it is exported indirectly. That covers an alias, an import, a re-export, a function that returns it, and properties assigned after it is declared.

<!-- entry: fix -->
