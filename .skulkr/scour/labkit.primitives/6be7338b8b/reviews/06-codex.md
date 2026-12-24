# labkit.primitives single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked job progress and error states, floating-panel persistence, split sizing and focus, and the corresponding styles and stories.

## Findings

- **Per-item job failure reasons are available only through a hover tooltip** (low). `packages/labkit/src/primitives/JobProgress.tsx:62` renders the failure count as a non-focusable span and puts every explanation in its native title. Keyboard and touch users have no inline or actionable way to read which errors occurred after a partial success.
