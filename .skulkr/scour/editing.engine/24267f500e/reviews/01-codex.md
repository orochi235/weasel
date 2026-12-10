# editing_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered editing dependency adapters, paste and drop integration, preset exports, and selection state.

## Replacing a selection can retain the previous range anchor

Low severity. Confirmed by source inspection in `packages/editing/src/selection/useSelection.ts:79`. The selection API documents that an externally set selection ranges from its last ID. A replacement that retains the old clicked anchor also retains that anchor in the closure. For example, after clicking A and setting the selection to [A, B], a subsequent range click starts at A instead of B. Selection replacement needs to reset the anchor or establish one for the new selection.

## Returning to an empty scene can reapply the hook's initial selection

Low severity. Confirmed by source inspection in `packages/editing/src/selection/useSelection.ts:121`. The hook remembers only the most recently seeded scene. If the user clears scene A, switches to scene B, and returns to A with the same hook mounted, the initial IDs are applied again to A because its selection is empty. This can undo the user's deliberate clear. Track whether each scene has already been initialized for this hook instance.
