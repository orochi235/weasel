---
'@weasel-js/icons-plugin': patch
---

A bare `icons.gen` import, such as a path alias like `@ui/icons.gen`, is followed to the module the bundler resolves, even where a file of that relative path sits beside the importer.

<!-- entry: fix -->
