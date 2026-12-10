# forge.shell.part1_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered breadcrumbs, shell config validation, document instruments, edit following, action routing, frame links, and frame pooling.

## An accessibility check can stay pending after a frame fails to render

Medium severity. Confirmed by source inspection in `packages/forge/src/shell/frameLink.ts:189` and `packages/forge/src/shell/frameLink.ts:215`. The frame link accepts audit requests before the first render and queues them until a rendered message arrives. A frame fault displays an error but leaves those requests pending. If the connected frame never renders, the accessibility panel stays in its checking state and disables Re-check until the frame disconnects. Settle waiting audits when startup or rendering fails and let a later successful render accept a fresh audit.
