---
'@weasel-js/ui': minor
'@weasel-js/theme': minor
---

The rail-layout preferences dialog stays where it opened when the reader moves to a taller or shorter page.

Its top edge sits 10% down the window and its left edge where its settled width centers. Any modal `Dialog` can be pinned the same way with two new hooks, `--wzl-dialog-top` and `--wzl-dialog-left`, each a length or a percentage of the overlay; unset, a dialog is centered as before.

```css
.my-dialog {
  --wzl-dialog-top: 80px;
  --wzl-dialog-left: 10%;
}
```

<!-- entry: rank=5 behavior api visual -->
