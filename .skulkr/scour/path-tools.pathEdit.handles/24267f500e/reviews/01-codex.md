# path-tools.pathEdit_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked edit-mode entry and exit, anchor insertion and picking, drag setup and cleanup, handle locks, preview, symmetry, and extension marks.

## Findings

- **A failed anchor-drag startup can leave an extension session active** (low). `packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts:23` starts extensions in order. If a later extension throws, startup exits before returning the previously created drag objects, so their end callbacks never run. An earlier extension can retain gesture state or keep a snap session open after the drag fails to start.
