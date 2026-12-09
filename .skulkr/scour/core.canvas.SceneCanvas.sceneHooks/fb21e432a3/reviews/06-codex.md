# Weasel single-pass review of core.canvas.SceneCanvas.part2_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 21 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Canvas interaction hooks, viewport wiring, paint layers, and tool takeover | 1 |

## D1. Late tool takeover can leave Escape pointing at the internal default

- Where `packages/core/src/canvas/SceneCanvas/useToolKeybindings.ts:36` (`useToolKeybindings`)
- Severity low
- Scenario Mount a canvas with internal tools, then supply a takeover `ToolsApi` with a different active tool. After changing tools in the takeover, press Escape. The takeover hook already captured the internal active tool on mount, even though the hook was disabled at the time. Escape therefore does nothing if the ID is missing from the takeover, or selects the wrong default if the ID exists.
- Evidence Static trace. The second call initially receives `internalTools`. The underlying `useKeybindings` captures `tools.active` in a ref before consulting `enabled` and uses that captured ID to resolve Escape. No runtime probe.

Stopped after the requested single pass.
