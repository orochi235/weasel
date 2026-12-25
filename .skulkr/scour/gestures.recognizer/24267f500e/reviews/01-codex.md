# gestures_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered gesture kind mapping and exports, long-press state and feedback, click composition, and pointer and multi-touch recognition.

## A release beyond the drag threshold can still dispatch a click

Medium severity. Confirmed by source inspection in `packages/gestures/src/recognizer/pointerRecognizer.ts` at `move` and `release`. Only movement samples check displacement from the press. If the next sample with substantial displacement is the release itself, the press is still buffered and the recognizer dispatches a click. This can trigger a click binding at the end of a fast or sparsely sampled motion. The click decision should account for the release position.

## A reused pointer ID can corrupt multi-touch tap tracking

Low severity. Confirmed by source inspection in `packages/gestures/src/recognizer/multiTouch.ts` at `join` and `moved`, and in `pointerRecognizer.ts` at `liftFinger`. An episode stays open while at least two fingers remain after a lift. The lifted finger's original position stays in the map, so if its ID is reused during that episode, the replacement finger is measured from the old finger's position. A stationary replacement can invalidate an otherwise brief tap. The episode needs to retire a finger's position when that finger lifts while keeping the episode-level peak count and timing.
