# forge.shell.loupe_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered capture payloads, comparison conditions, scroll state, live lens updates, and pixel capture scheduling.

## An obsolete capture failure can replace the current lens message

Low severity. Confirmed by source inspection in `packages/forge/src/shell/loupe/pixelsLens.ts:124`. When the reticle leaves a story, the lens clears its target and displays the no-story message, but it leaves the capture's pending token in place. If that capture later fails, its handler still recognizes the token and replaces the current message with an error for the old target. Report capture errors only while their target remains current.

## Non-serializable trial state can throw before the loupe reports it as unavailable

Medium severity. Confirmed by source inspection in `packages/forge/src/shell/loupe/capturePayload.ts:88`. The payload builder strips undefined entries before entering the guarded JSON check. Ordinary JavaScript story state can contain shared objects with a back-reference. Preprocessing then recurses without a cycle check and throws instead of returning the documented unavailable result. Include preprocessing in the guarded serialization step.
