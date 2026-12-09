# Weasel single-pass review of core.canvas.deps_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 16 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Preview lifecycle, path-edit commits, insert placement, and dependency forwarding | 1 |

## D1. A replacement canvas can lose action previews

- Where `packages/core/src/canvas/deps/previewPaths.ts:33` (`createPreviewPaths`)
- Severity low
- Scenario Show a preview on canvas A, swap the API getter to canvas B before clearing that preview, then show another preview. The existing detach callback is still held for A, so no layer is registered on B. B redraws without the preview. A new show should attach its preview to the canvas the getter now returns.
- Evidence Static trace of the retained registration and the per-call API lookup. No runtime probe.

Stopped after the requested single pass.
