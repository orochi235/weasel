# font.outline_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered outline registration and replacement, lazy load and notification, glyph caching, and ordinary font-container handling.

## A superseded font load can still hold up export

Medium severity. Confirmed by source inspection in `packages/font/src/outline/outlineRegistry.ts:281`. A caller waiting for a variant checks whether its registration was replaced only after the old load completes. If a slow source is replaced by a ready registration, calls already waiting for that variant still wait on the obsolete source, even though subsequent calls can use the replacement. An export or text-to-path operation can stay pending indefinitely if the old source never settles. A waiter should be able to move to the current registration as soon as it changes.
