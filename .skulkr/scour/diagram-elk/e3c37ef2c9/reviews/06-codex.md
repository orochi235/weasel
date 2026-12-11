# diagram-elk single-pass review

Reviewed the five-file ELK adapter area at Weasel main commit `f93b57052d15f2a0fa558948cf98622d4121b6c0`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Layout loading, graph translation, placement, and route reconstruction | 1 |

## DIAGRAMELK-01 · P3 · A failed ELK initialization can persist across layout retries

The default runner cache at `packages/diagram-elk/src/elkPlan.ts:108` clears on import rejection. If the import succeeds but constructing ELK throws in the fulfillment callback, the cached promise rejects through a different path. Later layouts keep receiving that same rejection and never attempt to construct the runner again.

Static review only. Stopped after one pass.
