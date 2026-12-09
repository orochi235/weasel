# Weasel single-pass review of core.canvas.SceneCanvas.part1_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 11 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Gesture sources, insert previews, pose hit testing, and preset and layer composition | 1 |

## D1. A gesture source keeps notifying from the original dispatcher after its getter changes

- Where `packages/core/src/canvas/SceneCanvas/dispatcherGestureBounds.ts:85` (`createGestureSource`)
- Severity low
- Scenario A host keeps one gesture source and subscribes while its getter returns dispatcher A, then swaps in dispatcher B. Reads now show B’s gestures, but B’s changes never notify the subscriber. The subscription still listens to A. The documented cross-render dispatcher swap needs the notifications and reads to follow the same dispatcher. The built-in canvas creates a dispatcher for its lifetime and does not exercise this sequence.
- Evidence Static trace of `subscribe`, `getVersion`, and the gesture reads. No runtime probe.

Stopped after the requested single pass.
