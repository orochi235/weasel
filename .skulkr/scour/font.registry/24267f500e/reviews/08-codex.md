# font_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered atlas registration and replacement, variant and glyph fallback, font warming, and texture identity.

## Warming an atlas can finish before its replacement is available

Medium severity. Confirmed by source inspection in `packages/font/src/warmFonts.ts:86` and `packages/font/src/registerFont.ts:158`. A warm request captures the current atlas fetch promise. Replacing that variant starts a different fetch. If the original fetch finishes first, the registry drops its bitmap because those URLs no longer own the slot, but the original promise still resolves. The warm request can then report success with no drawable atlas while the replacement is loading. Warming should follow the active registration until the face the renderer will use is ready or its load fails.
