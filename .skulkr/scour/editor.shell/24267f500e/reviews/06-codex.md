# editor_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. The refreshed pass checked editor session opening, fallback migration, dependent-record cleanup, and failure handling.

## Failed migration can open an older session while the newer one remains in fallback storage

Medium severity. Confirmed by source inspection in `packages/editor/src/openSessionRecords.ts` at `openSessionRecords` and `moveFromFallback`. When fallback holds the newer document but writing it to the primary cache fails, the migration returns without deleting fallback. The outer opener treats that return as success and hands callers the primary cache, which can still contain the older document after rollback. The application can therefore open the older session without signaling that the newer one was left behind. Propagate the migration failure and keep the fallback session active until the newer document lands.
