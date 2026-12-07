# editing.tools — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered tool bindings and option handling, selection press and release behavior, eyedropper sampling, and opacity scrubbing.

## An old eyedropper sample can reach a new callback

Low severity. Confirmed by source inspection in `packages/editing/src/tools/eyedropper/useEyedropperTool.ts:88`. A pending sample is invalidated by a newer press, but its completion calls the latest callback. If the host changes the target of `onPick` while a sample is pending, the result of the old click can reach the new target even when there has been no click for it. Tie asynchronous samples to the callback or target active when the click was made.

## An active opacity scrub can continue on a replacement scene

Medium severity. Confirmed by source inspection in `packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts:109`. The scrub retains its original target IDs but reads and writes the latest scene prop. If a host replaces the scene while the key is held, rebasing can resolve those IDs to different nodes in the replacement scene, and the next wheel tick can edit them without a new selection or activation. A scrub session should be bound to the scene where it started.
