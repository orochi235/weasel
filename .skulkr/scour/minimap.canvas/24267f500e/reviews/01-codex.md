# minimap_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked detached and integrated minimap wiring, fit caching, linked cursors, and pan and zoom gestures.

## Findings

- **A one-finger minimap pan can jump when it resumes after a pinch** (low). `packages/minimap/src/actions.ts:93` marks the pan for rebasing only when its own finger delivers a move during the pinch. If that finger stays still while the second finger moves and then lifts, the camera can have changed without marking the pan for rebasing. The next one-finger move then recenters using the pre-pinch offset. The existing handoff test moves both fingers, so it covers the path that does set the flag.

The separate missing release-position update is already in the ledger.
