# font_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered font-load notifications, dynamic glyph allocation, variant fallback, metrics, atlas source tracking, and machine-font registration.

## Disabling machine outlines can remove faces registered by the app

Medium severity. Confirmed by source inspection in `packages/font/src/machineFonts.ts:115`. Enabling machine outlines preserves a variant the app already registered. Disabling walks every outline in each currently enrolled family and unregisters it regardless of who registered it. It can therefore remove the app's own face. Conversely, a face installed by the enable operation can survive disable if its family was unenrolled in the meantime. The disable operation needs to release the registrations owned by the corresponding enable operation.
