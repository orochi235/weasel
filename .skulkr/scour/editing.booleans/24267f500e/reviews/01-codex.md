# editing_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered active paints and selection writes, boolean result placement, clipboard materialization and repeat paste, and editing dependency adapters.

## Repeat paste can interpret container-local poses as world poses

Medium severity. Confirmed by source inspection in `packages/editing/src/clipboard/clipboardOps.ts:78). The hook tries to snapshot newly pasted nodes immediately. For a state-backed adapter that has not applied the update yet, it instead stores the created nodes in the clipboard. Those nodes can have poses local to a page or transformed container, while the next paste consumes the clipboard snapshot representation, whose root poses are in world coordinates. Repeated paste can jump or land at the wrong offset. The fallback should retain a valid world-space snapshot.

## Initial swatches can disagree with the next shape's paint

Low severity. Confirmed by source inspection in `packages/editing/src/activePaints/activePaints.ts:99`. A custom initial fill or stroke exists only as a fallback in the active-paints reader until a value is written. Shape tools sharing the same empty option store resolve their own defaults instead. A host can therefore show a custom starting swatch while the first shape uses the tool's default. The custom initial paint needs to reach both readers.
