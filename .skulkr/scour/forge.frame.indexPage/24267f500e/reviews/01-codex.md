# forge.frame_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered story lifecycle, index previews, config variants, and fullscreen fitting.

## A fullscreen preview can keep its old fitted height after its content disappears

Low severity. Confirmed by source inspection in `packages/forge/src/frame/index/useFullscreenFit.ts:32`. When a fullscreen story changes from tall content to rendering no child, the mutation callback reattaches resize observation to an empty child list. It does not schedule a measurement, so the old height override persists and leaves a blank oversized cell. Schedule a fit when the child list changes, including when it becomes empty.

## A disposed story session can still announce that it rendered

Low severity. Confirmed by source inspection in `packages/forge/src/frame/storySession.tsx:47`. The first render waits for fonts and then schedules a frame callback. Disposal only removes the stale-answer subscription, so a session that is disposed before the font wait settles can still send its old rendered notification. Suppress pending render notifications after disposal.
