---
'@weasel-js/loupe': minor
---

New `loupe.toggle` and `loupe.copy` actions show or hide a loupe and copy the color under it.

`createLoupeToggleAction` and `createLoupeCopyAction` build them.

The toggle binds F2 between gestures unless given another key, or none for `null`. The copy takes the clipboard write and a refusal report as inputs, so the package stays free of DOM and UI dependencies. Registry-drawn chrome reads `active` and `enabled` when an action registers, so register a fresh one when the lens shows, hides, or gains or loses a color.

```ts
const toggle = createLoupeToggleAction({ shown: () => visible, setShown });
const copy = createLoupeCopyAction({ color: () => hex, write: copyText, refused: (hex) => toast.warn(`${hex} was not copied`) });
```

<!-- entry: api -->
