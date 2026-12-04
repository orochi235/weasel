---
'@weasel-js/core': minor
---

`replacePages(scene, pages)` empties a scene and gives it a new page run, for a New or an Open; `onePage(size, id?)` is a one-page `PagesDoc`.

`replacePages` removes every root, locked content included, then lays out `pages.pages` by `pages.layout`, and returns the run's id. Its options take `pasteboard` and `layer` as `createPageRun`'s do. Call it inside the batch that replaces the document, so the replacement is one undo entry.

<!-- entry: api -->
