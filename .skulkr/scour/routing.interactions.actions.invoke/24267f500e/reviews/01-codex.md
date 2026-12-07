# routing.interactions.actions_2 single-pass review

Reviewed Weasel main at `f5edabf4c197303c561114fba87afef86833d4ed`. The static pass focused on action tuning, command updates, ongoing invocations, and last-operation state.

## Findings

- **An ongoing control can keep editing its previous registry after a scope change** (medium). `packages/routing/src/interactions/actions/useOngoingAction.ts:61` reuses an active handle based only on the action ID. When a mounted control receives a different actions registry with the same ID and the original handle remains active, the next input or commit still goes to the old handle. Its edit can therefore land in a former scope instead of the scope the control currently displays.
