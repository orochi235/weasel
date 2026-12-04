---
'@weasel-js/editor': minor
---

`<PageStrip pages={pages} />` draws a document's page tabs with their context menu, and registers the page commands.

It takes `usePageCommands`' options (`ids`, `add`, `addLabel`, `beforeRemove`), plus `className`, `onAdd` for the + button, and `onSetup(id)`, which registers Page Setup… and puts it at the head of each tab's context menu.

<!-- entry: rank=5 new api -->
