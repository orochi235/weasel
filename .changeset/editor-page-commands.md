---
'@weasel-js/editor': minor
---

`usePageCommands` registers Add Page, Delete Page, and Next and Previous Page on Page Down and Page Up for a `DocPages`.

The ids default to `page.add`, `page.delete`, `page.next` and `page.previous` (`PAGE_COMMANDS`); `pageCommandsFor('chart.page')` puts them under an app's own prefix, passed as `ids`. Delete Page takes the page in `params.page`, else the shown one. `add` and `addLabel` replace what Add Page runs, and `beforeRemove(id)` runs just before a delete, such as leaving an open mode. `usePageSetupCommand(pages, open, ids?)` registers Page Setup…. `pageMenuFor(ids, { setup })` builds the menu bar's Page menu runs, and `pageTabMenusFor(ids, { setup })` a page tab's context menu.

<!-- entry: rank=5 new api -->
