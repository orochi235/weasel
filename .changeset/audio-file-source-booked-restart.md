---
"@weasel-js/audio": patch
---

A graph file source restarted before its booked stop resumes where the file is at the restart, with one voice playing, and a `rate` write before a restart booked ahead moves the offset it resumes from.

A graph oscillator or noise source restarted before its booked stop likewise stops the old voice at the restart.

<!-- entry: fix -->
