# Weasel single-pass review of core.canvas.part3

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 49 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Canvas and view lifecycle, layer composition, and registration ownership | 1 |

## D1. Promoting a waiting view can interfere with a different view ID’s handoff

- Where `packages/core/src/canvas/viewIdClaims.ts:17` (`createViewIdClaims`)
- Severity low
- Scenario Two view IDs each have a live holder and a waiting view. Both holders rebuild their registrations in the same commit, with their old registrations removed before their new ones register. Both removals promote a waiter, but the second promotion overwrites the handoff record for the first ID. The first holder’s replacement then queues behind its waiter instead of reclaiming the ID as it would when rebuilding alone.
- Evidence Static trace. A single handoff variable protects the current task’s promotions across all IDs. No runtime probe.

Stopped after the requested single pass.
