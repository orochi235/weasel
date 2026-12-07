# routing single-pass review

Reviewed Weasel main at `af682529623f297042eb61cc5615ced83b3e480e`. The static pass focused on menu state and preference writes, contribution selection, and drag ingestion.

## Findings

- **The earlier mixed file-and-text ingestion findings no longer match this source.** `packages/routing/src/ingestion/ingestItems.ts:100` now checks whether any files were materialized before using the FileList fallback. The preview path at line 137 similarly checks for a pending file specifically.
- **The earlier stale menu-row findings were rechecked.** The paint color setter reads the current stored value at `packages/routing/src/menus/compoundRows.ts:213`. Releasing a menu definition now re-resolves or closes its open menu at `packages/routing/src/menus/menuHost.ts:121`.

No new distinct finding confirmed in this pass.
