# hud.widgets_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered button, image, and label widgets, list layout and scrolling, keyboard and pointer activation, and list accessibility. Compared candidates with the existing HUD widget defects.

## A list can carry its type-ahead query across focus changes

Low severity. Confirmed by source inspection in `packages/hud/src/widgets/list/listNav.ts` at `key` and `focus`. Changing focus leaves the type-ahead buffer intact. If a user leaves the list and returns before the buffer expires, the first character of the new visit can be appended to the previous query. The list can highlight a different row from the one a fresh search would find, or leave the highlight where it was. Reset the buffer when the focus session ends.
