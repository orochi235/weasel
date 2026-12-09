# Weasel single-pass review of core.core.layers_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the eight files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Layer visibility, wrappers, cache dependencies, and compositing | 1 |

## D1. A gated layer can lose the receiver of its cache-key and hit-test methods

- Where `packages/core/src/core/layers/gateLayer.ts:27` (`gateLayer`)
- Severity low
- Scenario Wrap a class-based render layer whose `deps` method reads instance state via `this`. Drawing the wrapper calls the extracted method without its receiver. It throws, so the layer disappears even while the predicate is true. A `hitTest` method that reads instance state can fail for the same reason.
- Evidence Static trace. The draw path calls `layer.draw` directly, but the deps and hit-test wrappers call destructured methods. The layer draw loop catches a deps failure and returns no commands. No runtime test.

Stopped after the requested single pass.
