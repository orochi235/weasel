# core.domains.paths_1 review

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`.

## Pass 1

Reviewed anchor data and markers, anchor hit selection, editable path storage, node frames and origin projection, and path edit extensions and state. One finding from static inspection.

### Low — A committed path lookup can follow an ancestor's live preview

`packages/core/src/domains/paths/nodeFrame.ts:91` applies the requested document read to the target node's pose, then folds it through `nodeFrameOf`, which always uses `scenePoseFrame`. That parent frame honors live pose overrides. The extension context in `packages/core/src/canvas/deps/pathEditCommits.ts:40` uses this lookup to provide a committed editable path in world space. If a container has an active pose preview, an extension can receive its child's path in a different position from the committed path it requested.
