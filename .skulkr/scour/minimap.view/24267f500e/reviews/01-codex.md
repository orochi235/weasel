# minimap_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked fit bounds and subscriptions, indicator and linked cursor drawing, pointer mapping, and the detached minimap's controlled camera adapter.

## Findings

- **An unrelated minimap render can discard pending camera movement** (low). `packages/minimap/src/useMinimapInput.ts:42` clears the last requested camera view after every commit. If the parent applies camera changes on a deferred update, a local render such as a linked-cursor update can commit first, while the main-view prop is still old. A second wheel or pinch sample then computes from the old camera instead of compounding with the first, losing part of the user's movement.

The ledger already covers indicator dash distortion with a nonuniform fit.
