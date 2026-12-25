---
'@weasel-js/clock': major
---

`useClockLoop` keeps playing clocks shown in a visible popout while the opener's tab is hidden, on the popout's own frames, and skips a clock whose every target is in a hidden window.

Every clock is rebased as the frames move between windows, so neither move shows as a jump.

<!-- entry: fix -->
