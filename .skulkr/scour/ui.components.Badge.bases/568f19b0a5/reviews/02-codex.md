# ui.components.Badge.bases single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on base perimeter sampling, chamfers, and dimensions used by badge edge profiles.

## Findings

- **A zero-length polygon edge can produce a zero normal** (existing ledger finding, still present). `packages/ui/src/components/Badge/bases/polygonSampler.ts:30` accepts a zero-length first edge when the perimeter distance wraps to zero. With both edge components zero, the normal remains zero at lines 39–40, so an edge profile that needs to offset that sample has no direction there.

No new distinct finding confirmed in this pass.
