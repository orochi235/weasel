# forge.shell.loupe_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered live copies, comparison menus, capture inputs, pixel capture availability, and scroll synchronization.

## An older availability check can reverse the result of a newer capture

Low severity. Confirmed by source inspection in `packages/forge/src/shell/loupe/captureClient.ts:46`. Polls and capture requests share one status and both publish on completion. If a poll is still pending when a later capture succeeds, an older unavailable response can arrive afterward and make the Pixels option appear unavailable despite the successful capture. Order availability updates so an older request cannot overwrite a newer result.

## Live copies can stop following scroll when a story replaces its scroll element

Low severity. Confirmed by source inspection in `packages/forge/src/shell/loupe/LiveCopies.tsx:149`. The effect attaches a listener to the scroll element found inside the story host. Its dependencies track the host and the sync callback, so replacing the scroll child while keeping the same host leaves the listener attached to the old child. Scroll changes in the replacement no longer reach the loupe until some other change reattaches the listener. Track the current scroller or listen at the stable host.
