# editor_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered editor composition, page and file commands, export feedback, and session storage and migration.

## Migration can promote a dependent record when the scene is missing

Medium severity. Confirmed by source inspection in `packages/editor/src/openSessionRecords.ts:64`. Fallback reads omit missing or unreadable keys. If neither backend has a scene but the fallback still has its undo record, the migration treats that first available record as the primary entry and can clear the fallback after storing it. The new backend then contains history without its scene. Migration needs to require the named primary key before moving dependent records.

## Overlapping session saves can attach old history to a newer scene

Medium severity. Confirmed by source inspection in `packages/editor/src/sessionStore.ts:187`. Each save awaits the document flush and then restores its own dependents wherever their slots are absent. If two saves reach the document stage together, the older save can install its dependents after the newer scene has taken the document slot. The newer save then sees occupied dependent slots and leaves them alone. Serialize writes for the session or tie dependent writes to the exact document save that landed.
