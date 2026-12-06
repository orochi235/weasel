# Weasel single-pass review of core

> Dealt by skulkr from a review of `core`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 38 files in the pinned `core` partition area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Affordance painting and hits, input and provider lifecycle, layout drops, and tool bindings | 1 |

## D1. Unmounting one pointer publisher can clear another publisher's position

- Where `packages/core/src/input/usePublishPointer.ts:43` (`clear`)
- Severity medium
- Scenario Two surfaces use the same pointer provider and neither has a view registry. After the pointer moves over the first surface, unmount the second surface. The second surface can clear the first surface's position even if it has never published. Paste-at-pointer and other readers then lose the current position until the next move. Removing the second publisher should preserve the position owned by the first.
- Evidence Static trace. The cleanup at line 82 calls `clear`, which compares only view IDs. The local view ID starts at `null` and the default canvas publisher in `packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx` also publishes `null` as the view ID. No runtime probe.

Stopped after the requested single pass.
