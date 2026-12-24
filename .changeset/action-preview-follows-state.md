---
'@weasel-js/ui': minor
'@weasel-js/routing': minor
---

An action button's preview appears when the button is enabled under a resting pointer, and changes when what pressing would do does

`ActionButton` takes `previewOf`, what its `preview` shows, compared by value: pass it where one button's preview can change while it is hovered. `useLeafAction` supplies it. An `ActionScope` answers `target()`, which scope an action would run in now.

<!-- entry: fix api -->
