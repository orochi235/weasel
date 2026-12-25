# path-tools.pathEdit_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked anchor action and tool wiring, selection and geometry edits, segment bending, and drag snapping.

## Findings

- **Anchor commands can appear available when path constraints reject the edit** (low). `packages/path-tools/src/pathEdit/anchorEditing.ts:89` checks whether a command changes the scratch geometry. The commit path at line 72 also asks the path-edit extensions to finish the edit and can reject it. As a result, commands using the scratch check for availability can show as enabled and then do nothing when a constraint prevents the edit.
- **Changing the Drape radius can leave stale self-snap targets** (low, existing ledger finding, still present). `packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts` builds the edited path's stationary snap targets only when the drag session starts. A later radius change can move geometry that the session still offers at its original location.
