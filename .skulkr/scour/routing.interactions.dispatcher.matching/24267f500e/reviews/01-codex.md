# routing.interactions.dispatcher_3 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on invocation contexts, input matching, ranking, and UI-driven gesture ownership.

## Findings

- **Auto-commit hands the outgoing UI action the incoming action's dependencies** (medium). `packages/routing/src/interactions/dispatcher/uiOngoing.ts:85` passes the new invocation's dependencies to `commitPrior`, which constructs the old handle's end context from them at line 38. The ordinary end path at line 67 uses the dependencies the handle started with. When two controls begin the same action ID through a shared dispatcher with different dependency scopes, a prior handle that reads the end context can commit against the wrong scope.
