---
"@weasel-js/audio": patch
---

Moving an insert later in a bus's chain crossfades only that insert out and back in, rather than pulling every insert it passes out of the signal for the length of the move.

<!-- entry: rank=-5 fix -->
