# Weasel single-pass review of core.core.ops

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 24 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Undo capture, tree ordering, and multi-write rollback | 1 |

## D1. A failed multi-parent reorder can leave an earlier parent reordered

- Where `packages/core/src/core/ops/reorder/setChildOrder.ts:48` (`createSetChildOrderOp`)
- Severity low
- Scenario An adapter returns its live child array and updates it in place. A two-parent reorder succeeds on the first parent and is refused on the second. The first parent's rollback entry points to the array already changed by the successful write, so rollback leaves its new order in place. The operation promises all-or-nothing behavior.
- Evidence Static trace. The initial undo entries are copied, while the per-write rollback entries keep the live array reference. No runtime probe.

Stopped after the requested single pass.
