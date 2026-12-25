---
'@weasel-js/core': major
'@weasel-js/routing': minor
'@weasel-js/path-tools': patch
'@weasel-js/editing': patch
---

An anchor drag previews everything a path-edit extension commits with it: the data it sets on another node, and the nodes it removes

The drag preview showed only the other nodes' new paths. A data-only change to another node was left out, and a
node the commit deletes stayed on screen until release. The ghost and the published scene now show the commit
as it will land, and a cancel shows all three as they were.

A gesture says which nodes its commit deletes with the new `OngoingHandle.previewRemoves()`. The preview ghost
leaves them out, and `publishPreviews` hides them through a `hidden` field that `ShownOverride` now carries.
A whole-node transform reports a follower's removals the same way: a `TransformFollower.preview` may answer a
`TransformPreviewRemoval` (`{ id, remove: true }`), and `TransformPreview` has `previewRemoves()`.

Breaking: `FinishedEditFrame.others` holds `PathEditOther` entries (`{ id, path?, data? }` or `{ id, remove: true }`)
in place of `{ id, path }`, and `EditAnchorsDep.editedShapes` maps a deleted node to `null`:

```ts
const changed = frame.others.find((o) => o.id === target);
if (changed?.remove) return; // was always a path before
const path = changed?.path ?? current;
```

<!-- entry: fix, breaking -->
