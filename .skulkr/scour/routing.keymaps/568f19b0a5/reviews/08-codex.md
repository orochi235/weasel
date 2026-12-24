# routing.keymaps single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass checked gesture capture, leader bindings, keymap stack transitions, and hint descriptions against the existing ledger.

## Findings

- **Several older capture findings no longer match main.** `packages/routing/src/keymaps/captureGesture.ts:87` ignores composition events and filters repeats before selection. It also flushes a pending click before interpreting Escape at line 94.
- **The older missing drag-button and wheel-direction labels no longer match main.** `packages/routing/src/keymaps/describeKeymap.ts:42` names alternate drag buttons, and line 46 includes a bound wheel direction.

No new distinct finding confirmed in this pass.
