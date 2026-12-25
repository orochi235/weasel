---
'@weasel-js/core': patch
---

A `KeyState` releases a key that reports no `code` when its keyup reports a different key, as `!` let go after Shift comes up as `1`.

When the keyup's `keyCode` names the press it releases that one; otherwise it releases every key down without a `code`, since a key let go early is better than one held down with nothing held.

<!-- entry: fix -->
