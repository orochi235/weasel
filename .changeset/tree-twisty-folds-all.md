---
'@weasel-js/ui': minor
---

`Tree`: a Cmd-click (Ctrl-click off Apple platforms) or Shift-click on a branch's twisty opens every branch in the tree if that branch was closed, or closes every one if it was open, in a single `onExpandedChange`. It selects nothing and calls no `onAction`; a disabled branch keeps its state.

<!-- entry: new -->
