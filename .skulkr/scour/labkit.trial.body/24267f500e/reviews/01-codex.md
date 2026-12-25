# labkit.trial.part1_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked trial startup and body composition, missing-instrument handling, the floating sidebar, eyedropper routing, and the trial story and styles.

## Findings

- **An iframe-hosted floating sidebar can lose focus after undocking a section** (low). `packages/labkit/src/trial/FloatSidebar.tsx:48` checks the global document to detect focus falling back to the body. When the trial is rendered through a portal into a same-origin iframe, focus falls back to the iframe's body while the global document can still report the iframe element as focused. The sidebar then skips its focus recovery and Escape may no longer be routed to the open settings panel.
