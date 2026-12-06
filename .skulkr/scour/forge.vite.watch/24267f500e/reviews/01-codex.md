# forge.vite.part2_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered TypeDoc indexing and signatures, virtual modules, warning deduplication, watcher diagnostics and recovery, and wrapper resolution.

## Watch events from an old server can suppress recovery on its replacement

Low severity. Confirmed by source inspection in `packages/forge/src/vite/watchRecovery.ts` at `configureServer`. During a restart the same plugin instance can configure the new server before the old one closes. The old watcher's listeners remain active and write to the shared recovery state. If the old watcher reports an edit that the replacement misses, its callback can stamp the replacement's served file with the new modification time even though the replacement still serves the old module. Recovery then sees no change to replay. Scope watcher callbacks to the server that installed them.
