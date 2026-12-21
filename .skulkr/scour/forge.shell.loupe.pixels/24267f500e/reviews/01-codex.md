# forge.shell.loupe_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered pixel-source caching, readout consumers, token-chain display, trial hit geometry, and source subscriptions.

## A newer capture can close a bitmap a caller is still using

Medium severity. Confirmed by source inspection in `packages/forge/src/shell/loupe/pixelsSource.ts:58`. The source returns the same bitmap it holds in its side cache. When another capture replaces that side, the source closes the old bitmap without knowing whether a caller still holds it. A consumer that waits for another capture before examining both can receive a bitmap whose backing data is already closed. Give returned captures an explicit lifetime that survives concurrent cache replacement.
