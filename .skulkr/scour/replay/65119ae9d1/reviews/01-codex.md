# replay single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked recorder and replay event lifecycles, recording I/O, session attachment, and the canvas action entry points.

## Findings

- **Recording picker failures bypass the replay error handler** (medium). `packages/replay/src/session.ts:110` awaits the host picker before entering the try block that calls `host.failed`. If the picker throws or rejects, the session's play promise rejects without notifying the host through that handler. The canvas replay action at `packages/replay/src/canvas.ts:62` discards the promise, so the action can fail without its normal user-facing error feedback.
