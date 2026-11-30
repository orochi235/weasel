---
'@weasel-js/icons-plugin': patch
---

A dev server rooted above the app, such as at a monorepo root, takes in a regenerated icon table only for a namespace the app already uses or an `icons.gen` it imports, so other apps' tables no longer join its catalog or reload the page.

<!-- entry: fix -->
