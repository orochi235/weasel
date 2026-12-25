---
'@weasel-js/routing': minor
'@weasel-js/gestures': minor
---

An action can tell a release the page never saw from a real one: `InvocationCtx.unseenRelease` is set on such a drag's end

A drag let go off the window ends at the next move with no button held. That ending's context now carries `unseenRelease: true`, whose `world` is where the pointer came back rather than where it was let go. The `pointerup` input event and the recognizer's `PointerSample` carry the same fact as `unseen`.

<!-- entry: api -->
