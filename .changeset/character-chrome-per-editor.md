---
'@weasel-js/ui-canvas': major
---

Character controls keep open only the text editor they belong to.

Replace the `isCharacterChrome` import with `useCharacterChrome()`. Pass the hook's `owner` to `CharacterOptions` and its `isEditorChrome` predicate to the text edit hook.

<!-- entry: rank=10 breaking api fix -->
