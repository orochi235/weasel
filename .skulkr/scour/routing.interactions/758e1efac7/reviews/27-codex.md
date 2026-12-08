# routing.interactions single-pass review

Reviewed Weasel main at `f5edabf4c197303c561114fba87afef86833d4ed`. The static pass focused on gesture activation and teardown, scroll-aware handle coordinates, and carry and sweep hit testing.

## Findings

- **A sweep can miss an item crossed between samples** (existing ledger finding, still present). `packages/routing/src/interactions/sweep/sweep.ts:150` takes a bounded set of point samples along each move segment. A narrow item or a segment clipping just the corner of a larger item can lie between those samples and receive no enter callback.
- **Two earlier gesture findings no longer match this source.** The sweep now visits the commit point at `packages/routing/src/interactions/sweep/sweep.ts:160`. A threshold drag now checks that the pointer session is still active after the start callback, before delivering the move at `packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts:80`.

No new distinct finding confirmed in this pass.
